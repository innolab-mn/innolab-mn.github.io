import XmasTreeOrder from "@/app/_components/xmas-tree-order";

export const metadata = {
  title: "Гэр бүлийн нэртэй гацуур — InnoLab",
  description: "Гэр бүлийнхнийхээ нэрээр бүтсэн шинэ жилийн гацуурыг 3D-ээр загварчлан захиалаарай. 3 хоногт хүргэнэ.",
  alternates: { canonical: "/creative/family_name_xmas_tree" },
};
export default function Page() { return <XmasTreeOrder locale="mn" />; }
