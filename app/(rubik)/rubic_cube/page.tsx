import RubikCube from "@/app/_components/rubik-cube";

export const metadata = {
  title: "Рубик шооны загварууд — InnoLab",
  description: "OLL 57, PLL 21, F2L 82 тохиолдлын зурагтай загвар. Цээжилсэн алгоритмаа тэмдэглэж, анхан, дунд, ахисан шатны PDF гарын авлагыг татаж аваарай.",
  alternates: { canonical: "/rubic_cube" },
};
export default function Page() { return <RubikCube />; }
