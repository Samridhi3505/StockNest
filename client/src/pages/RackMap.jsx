
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "../styles/RackMap.css";

const API_URL = "https://stocknest-a8s5.onrender.com/api";

function RackMap() {
  const [searchParams] = useSearchParams();

  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [racks, setRacks] = useState([]);
  const [boxes, setBoxes] = useState([]);

  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [selectedRack, setSelectedRack] = useState("");
  const [highlightedBox, setHighlightedBox] = useState("");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  // Fetch warehouse structure
  const fetchWarehouse = async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API_URL}/warehouse/map`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load warehouse map.");
      }

      setBuildings(data.buildings || []);
      setFloors(data.floors || []);
      setRacks(data.racks || []);
      setBoxes(data.boxes || []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouse();
  }, []);

  // Automatically select location received from Find Stock
  useEffect(() => {
    const buildingId = searchParams.get("building");
    const floorId = searchParams.get("floor");
    const rackId = searchParams.get("rack");
    const boxId = searchParams.get("box");

    if (!buildingId || !floorId || !rackId || !boxId) return;

    const boxExists = boxes.some(
      (box) => String(box.id) === String(boxId)
    );

    if (!boxExists) return;

    setSelectedBuilding(buildingId);
    setSelectedFloor(floorId);
    setSelectedRack(rackId);
    setHighlightedBox(boxId);
  }, [searchParams, boxes]);

  // Select building manually
  const handleBuildingChange = (e) => {
    setSelectedBuilding(e.target.value);
    setSelectedFloor("");
    setSelectedRack("");
    setHighlightedBox("");
  };

  // Select floor manually
  const handleFloorChange = (e) => {
    setSelectedFloor(e.target.value);
    setSelectedRack("");
    setHighlightedBox("");
  };

  // Select rack manually
  const handleRackChange = (e) => {
    setSelectedRack(e.target.value);
    setHighlightedBox("");
  };

  const filteredFloors = floors.filter(
    (floor) =>
      String(floor.building_id) === String(selectedBuilding)
  );

  const filteredRacks = racks.filter(
    (rack) =>
      String(rack.floor_id) === String(selectedFloor)
  );

  const filteredBoxes = boxes.filter(
    (box) =>
      String(box.rack_id) === String(selectedRack)
  );

  const getLevelBoxes = (levelId) => {
    return filteredBoxes.filter(
      (box) => String(box.level_id) === String(levelId)
    );
  };

  const totalQuantity = filteredBoxes.reduce(
    (total, box) => total + Number(box.quantity || 0),
    0
  );

  if (loading) {
    return <main><p>Loading warehouse map...</p></main>;
  }

  return (
    <main>
      <h1>Warehouse Rack Map</h1>

      <p>
        Explore warehouse buildings, floors, racks, levels, and boxes.
      </p>

      <button type="button" onClick={fetchWarehouse}>
        Refresh Map
      </button>

      {message && <p role="alert">{message}</p>}

      <section>
        <h2>Select Warehouse Location</h2>

        <div>
          <label htmlFor="building">Building</label>
          <select
            id="building"
            value={selectedBuilding}
            onChange={handleBuildingChange}
          >
            <option value="">Select Building</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="floor">Floor</label>
          <select
            id="floor"
            value={selectedFloor}
            onChange={handleFloorChange}
            disabled={!selectedBuilding}
          >
            <option value="">Select Floor</option>
            {filteredFloors.map((floor) => (
              <option key={floor.id} value={floor.id}>
                {floor.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rack">Rack</label>
          <select
            id="rack"
            value={selectedRack}
            onChange={handleRackChange}
            disabled={!selectedFloor}
          >
            <option value="">Select Rack</option>
            {filteredRacks.map((rack) => (
              <option key={rack.id} value={rack.id}>
                {rack.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {selectedRack && (
        <>
          <section>
            <h2>Rack Overview</h2>

            <p>
              Selected rack: {
                filteredRacks.find(
                  (rack) => String(rack.id) === String(selectedRack)
                )?.name
              }
            </p>

            <p>Total Boxes: {filteredBoxes.length}</p>
            <p>Total Quantity: {totalQuantity}</p>
          </section>

          <section>
            <h2>Rack Layout</h2>

            {filteredBoxes.length === 0 ? (
              <p>No boxes found in this rack.</p>
            ) : (
              <div>
                {[
                  ...new Map(
                    filteredBoxes.map((box) => [
                      box.level_id,
                      {
                        id: box.level_id,
                        name: box.level_name || `Level ${box.level_id}`
                      }
                    ])
                  ).values()
                ].map((level) => {
                  const levelBoxes = getLevelBoxes(level.id);

                  return (
                    <section key={level.id}>
                      <h3>{level.name}</h3>

                      <div>
                        {levelBoxes.map((box, index) => {
                          const isHighlighted =
                            String(box.id) === String(highlightedBox);

                          return (
                            <article
                              key={box.id}
                              className={
                                isHighlighted
                                  ? "rack-box-card highlighted-box"
                                  : "rack-box-card"
                              }
                            >
                              <div className="rack-box-marker">
                                {index + 1}
                              </div>

                              <h4>{box.box_id}</h4>

                              <p>Item: {box.item_name || "—"}</p>
                              <p>Size: {box.size || "—"}</p>
                              <p>Colour: {box.colour || "—"}</p>
                              <p>Quantity: {box.quantity}</p>
                              <p>Column: {box.column_code || "—"}</p>

                              {isHighlighted && (
                                <strong className="selected-box-label">
                                  Selected Search Result
                                </strong>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {!selectedBuilding && (
        <p>Select a building to explore its warehouse layout.</p>
      )}

      {selectedBuilding && !selectedFloor && (
        <p>Select a floor to view its racks.</p>
      )}
    </main>
  );
}

export default RackMap;
