
const API_BASE_URL = "https://stocknest-a8s5.onrender.com/api";

// Common API request function
async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed with status ${response.status}`
    );
  }

  return data;
}

// HTTP methods
const api = {
  get(endpoint) {
    return request(endpoint, {
      method: "GET"
    });
  },

  post(endpoint, body = {}) {
    return request(endpoint, {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  put(endpoint, body = {}) {
    return request(endpoint, {
      method: "PUT",
      body: JSON.stringify(body)
    });
  },

  patch(endpoint, body = {}) {
    return request(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body)
    });
  },

  delete(endpoint) {
    return request(endpoint, {
      method: "DELETE"
    });
  }
};

// Authentication APIs
export const authAPI = {
  setupAdmin: (data) => api.post("/auth/setup-admin", data),
  login: (data) => api.post("/auth/login", data),
  getMe: () => api.get("/auth/me"),
  logout: () => api.post("/auth/logout")
};

// User / Crew APIs
export const userAPI = {
  getAll: () => api.get("/users"),
  create: (data) => api.post("/users", data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`)
};

// Dashboard APIs
export const dashboardAPI = {
  getDashboard: () => api.get("/dashboard")
};

// Stock APIs
export const stockAPI = {
  getAll: () => api.get("/stock"),

  search: (query) =>
    api.get(`/stock/search?q=${encodeURIComponent(query)}`),

  suggestions: (query) =>
    api.get(`/stock/suggestions?q=${encodeURIComponent(query)}`),

  create: (data) => api.post("/stock", data),

  update: (id, data) => api.put(`/stock/${id}`, data),

  clear: (id) => api.patch(`/stock/${id}/clear`),

  delete: (id) => api.delete(`/stock/${id}`)
};

// History APIs
export const historyAPI = {
  getAll: () => api.get("/history")
};

// Warehouse APIs
export const warehouseAPI = {
  getMap: () => api.get("/warehouse/map"),

  createBuilding: (data) =>
    api.post("/warehouse/buildings", data),

  updateBuilding: (id, data) =>
    api.put(`/warehouse/buildings/${id}`, data),

  deleteBuilding: (id) =>
    api.delete(`/warehouse/buildings/${id}`),

  createFloor: (data) =>
    api.post("/warehouse/floors", data),

  updateFloor: (id, data) =>
    api.put(`/warehouse/floors/${id}`, data),

  deleteFloor: (id) =>
    api.delete(`/warehouse/floors/${id}`),

  createRack: (data) =>
    api.post("/warehouse/racks", data),

  updateRack: (id, data) =>
    api.put(`/warehouse/racks/${id}`, data),

  deleteRack: (id) =>
    api.delete(`/warehouse/racks/${id}`),

  createLevel: (data) =>
    api.post("/warehouse/levels", data),

  updateLevel: (id, data) =>
    api.put(`/warehouse/levels/${id}`, data),

  deleteLevel: (id) =>
    api.delete(`/warehouse/levels/${id}`),

  createColumn: (data) =>
    api.post("/warehouse/columns", data),

  updateColumn: (id, data) =>
    api.put(`/warehouse/columns/${id}`, data),

  deleteColumn: (id) =>
    api.delete(`/warehouse/columns/${id}`)
};

// Export general API methods
export default api;
