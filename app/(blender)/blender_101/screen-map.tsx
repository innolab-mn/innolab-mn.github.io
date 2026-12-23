"use client";
import { useState } from "react";

// Байрлал нь layout-editors.webp зургийн хувиар (зүүн, дээд, өргөн, өндөр).
const parts = [
  { name: "Topbar", box: [0, 0, 100, 4.3], text: "Үндсэн цэс, ажлын орчны табууд. Файл нээх, хадгалах, рендерлэх үйлдэл эндээс эхэлнэ." },
  { name: "3D Viewport", box: [0, 4.3, 77.8, 80.2], text: "Загвараа бүтээж, байрлуулах үндсэн талбар. Ихэнх цагаа энд өнгөрөөнө." },
  { name: "Outliner", box: [78, 4.3, 22, 29.8], text: "Үзэгдэл дэх бүх объектын жагсаалт. Эндээс сонгож, нэрлэж, нууж болно." },
  { name: "Properties", box: [78, 34.3, 22, 62], text: "Сонгосон объект болон үзэгдлийн тохиргоо: байрлал, материал, рендер." },
  { name: "Timeline", box: [0, 84.7, 77.8, 11.6], text: "Хөдөлгөөнт дүрсний цагийн шугам. Тоглуулах, зогсоох, кадр сонгох." },
  { name: "Status Bar", box: [0, 96.4, 100, 3.6], text: "Яг одоо ямар товч юу хийхийг хэлж өгдөг мөр." },
];

export default function ScreenMap() {
  const [active, setActive] = useState(1);
  return (
    <div className="screen-map">
      <div className="map-picture">
        <img src="/assets/blender_101/layout-editors.webp" width="1442" height="767" alt="Blender-ийн Layout ажлын орчин" />
        <span className="map-focus" aria-hidden="true" style={{ left: `${parts[active].box[0]}%`, top: `${parts[active].box[1]}%`, width: `${parts[active].box[2]}%`, height: `${parts[active].box[3]}%` }} />
        {parts.map((part, i) => (
          <span key={part.name} className="map-hit" aria-hidden="true" onClick={() => setActive(i)} style={{ left: `${part.box[0]}%`, top: `${part.box[1]}%`, width: `${part.box[2]}%`, height: `${part.box[3]}%` }} />
        ))}
      </div>
      <div className="map-names" role="group" aria-label="Дэлгэцийн хэсэг сонгох">
        {parts.map((part, i) => (
          <button key={part.name} type="button" aria-pressed={i === active} onClick={() => setActive(i)}>{part.name}</button>
        ))}
      </div>
      <p aria-live="polite"><strong>{parts[active].name}.</strong> {parts[active].text}</p>
    </div>
  );
}
