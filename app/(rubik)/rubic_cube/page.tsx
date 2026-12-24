import RubikCube from "@/app/_components/rubik-cube";

export const metadata = {
  title: "Рубик шоо эвлүүлэх заавар ба загварууд — InnoLab",
  description: "Анхан шат: огт мэдэхгүй хүнд 7 алхмаар, нүүдэл бүрийг зурагтай. Дунд шат: CFOP, F2L, 4 харцын сүүлийн давхарга. Ахисан шат: OLL 57, PLL 21, F2L 82. Timer, цээжилсэн тэмдэглэгээ, PDF гарын авлага.",
  alternates: { canonical: "/rubic_cube" },
};
export default function Page() { return <RubikCube />; }
