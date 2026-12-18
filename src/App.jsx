import { Planet, IceCream } from "react-kawaii";
import WheelComponent from "./component/WheelComponent";
import OptionForm from "./component/OptionForm";
import MusicPlayer from "./component/MusicPlayer";
import useStoredOptions from "./hooks/useStoredOptions";
import "./App.css";

const DEFAULT_DATA = [
  {
    option: "Pizza",
    style: { backgroundColor: "#ffb3c6", textColor: "#5c3d5e" },
  },
  {
    option: "Burger",
    style: { backgroundColor: "#b5ead7", textColor: "#5c3d5e" },
  },
  {
    option: "Ramen",
    style: { backgroundColor: "#ffdac1", textColor: "#5c3d5e" },
  },
  {
    option: "Nasi Goreng",
    style: { backgroundColor: "#c7ceea", textColor: "#5c3d5e" },
  },
];

function App() {
  const { data, status, spinning, saving, revision, onSpinningChange, updateOptions } = useStoredOptions(DEFAULT_DATA);

  return (
    <div className="app">
      <div className="ambient-decor" aria-hidden="true">
        <span className="ambient-shape ambient-shape--1">✦</span>
        <span className="ambient-shape ambient-shape--2">♡</span>
        <span className="ambient-shape ambient-shape--3">✦</span>
        <span className="ambient-shape ambient-shape--4">☁</span>
        <span className="ambient-shape ambient-shape--5">♡</span>
        <span className="ambient-shape ambient-shape--6">✦</span>
      </div>
      <header className="app-header">
        <div className="app-brand">
          <span className="brand-mascot brand-mascot--left">
            <Planet size={48} mood="blissful" color="#FDA7DC" />
          </span>
          <h1 className="app-title">Wheel Picker</h1>
          <span className="brand-mascot brand-mascot--right">
            <IceCream size={40} mood="blissful" color="#a78bfa" />
          </span>
        </div>
        <MusicPlayer />
      </header>
      <main className="app-main">
        <WheelComponent key={revision} data={data} onSpinningChange={onSpinningChange} disabled={saving} />
        <OptionForm data={data} setData={updateOptions} disabled={spinning || saving} busyLabel={spinning ? "Spinning…" : saving ? "Saving…" : ""} status={status} />
      </main>
    </div>
  );
}

export default App;
