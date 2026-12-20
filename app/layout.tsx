import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "뇌혈관 3D 아틀라스",
  description: "뇌 구조와 혈관을 살펴보고 퀴즈로 복습하는 3D 신경해부 아틀라스",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}
