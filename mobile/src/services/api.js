import { API_BASE_URL } from "../config";
import { getSession } from "./session";

const handleResponse = async (res) => {
  if (!res.ok) {
    let message = "İstek başarısız.";
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }
  return res.json();
};

const authHeaders = () => {
  const { token } = getSession();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getEvents = async () => {
  const res = await fetch(`${API_BASE_URL}/api/events`, {
    headers: {
      ...authHeaders(),
    },
  });
  const data = await handleResponse(res);
  return data?.data ?? data;
};

const createEvent = async (payload) => {
  const res = await fetch(`${API_BASE_URL}/api/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await handleResponse(res);
  return data?.data ?? data;
};

const registerUser = async (payload) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

const loginUser = async (payload) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

const joinEvent = async (eventId, payload) => {
  const res = await fetch(`${API_BASE_URL}/api/events/${eventId}/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(payload || {}),
  });
  return handleResponse(res);
};

const leaveEvent = async (eventId, payload) => {
  const res = await fetch(`${API_BASE_URL}/api/events/${eventId}/join`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(payload || {}),
  });
  return handleResponse(res);
};

const getParticipantCount = async (eventId) => {
  const res = await fetch(`${API_BASE_URL}/api/events/${eventId}/participants/count`);
  const data = await handleResponse(res);
  return data?.data?.count ?? 0;
};

const getParticipants = async (eventId) => {
  const res = await fetch(`${API_BASE_URL}/api/events/${eventId}/participants`, {
    headers: {
      ...authHeaders(),
    },
  });
  const data = await handleResponse(res);
  return data?.data ?? [];
};

const getProfile = async () => {
  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: {
      ...authHeaders(),
    },
  });
  return handleResponse(res);
};

const updateProfile = async (payload) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

const startConversation = async (eventId) => {
  const res = await fetch(`${API_BASE_URL}/api/messages/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ eventId }),
  });
  return handleResponse(res);
};

const getConversations = async () => {
  const res = await fetch(`${API_BASE_URL}/api/messages`, {
    headers: {
      ...authHeaders(),
    },
  });
  return handleResponse(res);
};

const getMessages = async (conversationId) => {
  const res = await fetch(`${API_BASE_URL}/api/messages/${conversationId}`, {
    headers: {
      ...authHeaders(),
    },
  });
  return handleResponse(res);
};

const sendMessage = async (conversationId, text) => {
  const res = await fetch(`${API_BASE_URL}/api/messages/${conversationId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ text }),
  });
  return handleResponse(res);
};

export {
  getEvents,
  createEvent,
  registerUser,
  loginUser,
  joinEvent,
  leaveEvent,
  getParticipantCount,
  getParticipants,
  getProfile,
  updateProfile,
  startConversation,
  getConversations,
  getMessages,
  sendMessage,
};
