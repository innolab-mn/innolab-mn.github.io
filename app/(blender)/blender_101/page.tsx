import type { Metadata } from "next";
import BlenderCourse from "./blender-course";

export const dynamic = "force-static";
export const metadata: Metadata = {
  title: "Blender 101 — InnoLab",
  description:
    "Blender програмын анхан шатны хичээл: дэлгэцтэй танилцах, дүрс нэмэх, зөөх, эргүүлэх, сунгах.",
  robots: { index: false, follow: true },
};

export default function BlenderPage() {
  return <BlenderCourse />;
}
