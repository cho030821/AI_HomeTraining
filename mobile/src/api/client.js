import axios from 'axios';

let client = axios.create();

export const setBaseUrl = (ip) => {
  const baseURL = ip.startsWith('http') ? `${ip}/api` : `http://${ip}/api`;
  client.defaults.baseURL = baseURL;
  client.defaults.headers.common['ngrok-skip-browser-warning'] = 'true';
  console.log('Axios base URL set to:', baseURL);
};

export default client;
