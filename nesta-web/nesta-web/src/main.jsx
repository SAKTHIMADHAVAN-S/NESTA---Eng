import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./NestaApp.jsx";
import ConsentGate from "./Legal.jsx";
import InstallAppBanner from "./InstallAppBanner.jsx";

createRoot(document.getElementById("root")).render(<><ConsentGate><App /></ConsentGate><InstallAppBanner /></>);
if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(console.error);
