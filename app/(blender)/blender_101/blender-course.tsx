"use client";
import dynamic from "next/dynamic";
import { useMember } from "@/app/_components/use-member";
import { membershipConfigured } from "@/lib/supabase";

// Хичээлийн агуулгыг зөвхөн нэвтэрсний дараа татна.
const Lessons = dynamic(() => import("./lesson-view"), {
  ssr: false,
  loading: () => <p className="gate-status" role="status">Хичээлийг нээж байна…</p>,
});

// `.env.local`-гүй компьютер дээр `npm run dev`-ээр хичээлийг харах боломж. Build-д орохгүй.
const localPreview = process.env.NODE_ENV === "development" && !membershipConfigured;

function Gate({ ready, error, retry }: { ready: boolean; error: boolean; retry: () => void }) {
  if (!ready)
    return <p className="gate-status" role="status">Нэвтэрсэн эсэхийг шалгаж байна…</p>;
  return (
    <section className="gate">
      <div className="gate-text">
        <h2>Blender-ийг эхнээс нь сур</h2>
        <p>
          Анхан шатны долоон хичээл: дэлгэцтэй танилцах, дүрс нэмж хувиргах,
          дүрсийг засах, modifier ашиглах, зөв тор, материал хийх. Дасгалаар ширээ,
          гадил, шатрын хүү, цамхаг, уулын зам, харандааны сав хийнэ.
        </p>
        {error ? (
          <>
            <p role="alert">Бүртгэлийг шалгаж чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.</p>
            <div className="gate-actions">
              <button type="button" className="primary" onClick={retry}>Дахин оролдох</button>
            </div>
          </>
        ) : !membershipConfigured ? (
          <p role="status">Гишүүнчлэлийн систем одоогоор идэвхгүй байна.</p>
        ) : (
          <>
            <div className="gate-actions">
              <a className="primary" href="/login?next=/blender_101">Нэвтэрч үзэх</a>
              <a href="/register">Бүртгүүлэх</a>
            </div>
            <p className="gate-hint">Хичээл InnoLab-ийн бүртгэлтэй хэрэглэгчдэд нээлттэй.</p>
          </>
        )}
      </div>
      <img src="/assets/blender_101/table-exercise.webp" width="1200" height="750" alt="Хичээлийн төгсгөлд хийх модон тавцантай ширээний загвар" />
    </section>
  );
}

export default function BlenderCourse() {
  const { member, ready, error, retry } = useMember();
  return (
    <div className="course">
      <header className="topbar">
        <a href="/" className="home" aria-label="InnoLab — Нүүр">
          <img src="/favicon.svg" alt="" width="24" height="24" />
          <span>InnoLab</span>
        </a>
        <h1>Blender 101</h1>
        {member ? (
          <a href="/members" className="account">{member.firstName || member.username}</a>
        ) : (
          <a href="/login?next=/blender_101" className="account">Нэвтрэх</a>
        )}
      </header>
      {member || localPreview ? <Lessons memberId={member?.id ?? "preview"} /> : <main className="gate-area"><Gate ready={ready} error={error} retry={retry} /></main>}
    </div>
  );
}
