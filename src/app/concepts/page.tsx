import type { Metadata } from "next";
import ConceptsClient from "@/components/ConceptsClient";

export const preferredRegion = "icn1";

export const metadata: Metadata = {
  title: "핵심 개념·용어 정리 | 정처기 필기 연습",
  description:
    "정보처리기사 필기 5과목 핵심 개념·용어를 계산 예시, 비교표, 암기 포인트와 함께 정리한 학습 자료",
};

export default function ConceptsPage() {
  return <ConceptsClient />;
}
