import type { Metadata } from "next";
import FrequentClient from "@/components/FrequentClient";

export const preferredRegion = "icn1";

export const metadata: Metadata = {
  title: "자주 나오는 유사 문제 | 정처기 필기 연습",
  description:
    "정보처리기사 필기 기출·테마 문제를 과목별 텍스트 유사도로 묶어 반복 출제되는 유사 문제를 모아 보여 줍니다.",
};

export default function FrequentPage() {
  return <FrequentClient />;
}
