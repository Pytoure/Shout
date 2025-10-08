import axios from "axios";

const API_URL = "http:// http://192.168.67.108:3000 :5000/api/confide";

export const fetchMessages = async (token, pairId) => {
  const res = await axios.get(`${API_URL}/${pairId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.messages.map(msg => ({
    id: msg._id,
    text: msg.text,
    sender: msg.senderId === msg.receiverId ? "me" : "peer", // ajuster selon structure
  }));
};

export const sendMessageToPeer = async (token, { pairId, text }) => {
  const res = await axios.post(
    `${API_URL}/send`,
    { receiverId: pairId, text },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data.message;
};

export const requestAnonymityAPI = async (token, messageId) => {
  const res = await axios.post(
    `${API_URL}/anonymity/request`,
    { messageId },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data;
};

export const revealAnonymityAPI = async (token, messageId) => {
  const res = await axios.post(
    `${API_URL}/anonymity/reveal`,
    { messageId },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data;
};
