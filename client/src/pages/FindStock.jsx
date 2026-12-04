
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/FindStock.css";

const API_URL = "https://stocknest-a8s5.onrender.com/api";

function FindStock() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // Fetch autocomplete suggestions.
  useEffect(() => {
    if (search.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const timer = setTimeout(() => {
      fetchSuggestions(search.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const fetchSuggestions = async (query) => {
    try {
      const response = await fetch(
        `${API_URL}/stock/suggestions?q=${encodeURIComponent(query)}`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load suggestions.");
      }

      setSuggestions(data.suggestions || []);
      setShowSuggestions(true);
      setActiveIndex(-1);
    } catch (error) {
      console.error("Suggestion error:", error);
      setSuggestions([]);
    }
  };

  // Keyboard navigation.
  const handleSuggestionKeyDown = (e) => {
    if (e.key === "Escape") {
      setShowSuggestions(false);
      setActiveIndex(-1);
      return;
    }

    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    }

    if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    }
  };

  // Search stock.
  const handleSearch = async (e) => {
    if (e) e.preventDefault();

    const query = search.trim();

    if (!query) {
      setMessage("Please enter an item name, size, colour, or box ID.");
      setResults([]);
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      setShowSuggestions(false);

      const response = await fetch(
        `${API_URL}/stock/search?q=${encodeURIComponent(query)}`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Stock search failed.");
      }

      setResults(data.boxes || []);

      if (!data.boxes?.length) {
        setMessage("No matching stock found.");
      }
    } catch (error) {
      setResults([]);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Select suggestion.
  const selectSuggestion = (suggestion) => {
    const queryIsBoxId = /^box/i.test(search.trim());

    const value = queryIsBoxId
      ? suggestion.box_id
      : suggestion.item_name;

    setSearch(value || suggestion.box_id || suggestion.item_name || "");
    setShowSuggestions(false);
    setActiveIndex(-1);
  };

  // Display warehouse location.
  const getLocation = (item) => {
    return [
      item.building_name,
      item.floor_name,
      item.rack_name,
      item.level_number != null
        ? `Level ${item.level_number}`
        : null,
      item.column_code,
      item.box_id
    ]
      .filter(Boolean)
      .join(" → ");
  };

  // Navigate to selected box on Rack Map.
  const handleViewLocation = (item) => {
    if (
      !item.building_id ||
      !item.floor_id ||
      !item.rack_id ||
      !item.id
    ) {
      setMessage(
        "Location IDs are missing for this box. Please check the stock search API."
      );
      return;
    }

    const params = new URLSearchParams({
      building: String(item.building_id),
      floor: String(item.floor_id),
      rack: String(item.rack_id),
      box: String(item.id)
    });

    navigate(`/rack-map?${params.toString()}`);
  };

  // Format quantity.
  const formatQuantity = (quantity) => {
    return Number(quantity ?? 0).toLocaleString();
  };

  const totalQuantity = results.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );

  return (
    <main className="find-stock-page">
      <h1>Find Stock</h1>

      <p>
        Search warehouse inventory by item name, size, colour, or box ID.
      </p>

      <form onSubmit={handleSearch} className="search-box">
        <div className="search-input-wrap">
          <label htmlFor="stock-search">Search Inventory</label>

          <input
            id="stock-search"
            type="text"
            value={search}
            placeholder="Enter item name, size, colour, or box ID..."
            onChange={(e) => {
              setSearch(e.target.value);
              setActiveIndex(-1);
            }}
            onFocus={() => {
              if (search.trim().length >= 2) {
                setShowSuggestions(true);
              }
            }}
            onKeyDown={handleSuggestionKeyDown}
            autoComplete="off"
          />

          {showSuggestions && suggestions.length > 0 && (
            <ul className="suggestions">
              {suggestions.map((suggestion, index) => (
                <li key={suggestion.id ?? index}>
                  <button
                    type="button"
                    className={
                      activeIndex === index
                        ? "active-suggestion"
                        : ""
                    }
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    <strong>
                      {suggestion.box_id || "No Box ID"}
                    </strong>

                    <span>
                      {" — "}
                      {suggestion.item_name || "Unnamed Item"}
                    </span>

                    {suggestion.size && (
                      <small> · {suggestion.size}</small>
                    )}

                    {suggestion.colour && (
                      <small> · {suggestion.colour}</small>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {message && <p role="status">{message}</p>}

      {results.length > 0 && (
        <section>
          <h2>Search Results</h2>

          <p>
            Found {results.length} matching stock location(s).
          </p>

          <table>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Size</th>
                <th>Colour</th>
                <th>Box ID</th>
                <th>Quantity</th>
                <th>Warehouse Location</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {results.map((item, index) => (
                <tr key={item.box_id ?? item.id ?? index}>
                  <td>{item.item_name || "—"}</td>
                  <td>{item.size || "—"}</td>
                  <td>{item.colour || "—"}</td>
                  <td>{item.box_id || "—"}</td>
                  <td>{formatQuantity(item.quantity)}</td>
                  <td>
                    {getLocation(item) || "Location unavailable"}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleViewLocation(item)}
                    >
                      View on Rack Map
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Total Matching Quantity</h3>
          <p>{formatQuantity(totalQuantity)}</p>
        </section>
      )}
    </main>
  );
}

export default FindStock;
