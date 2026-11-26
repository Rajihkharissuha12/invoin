import ComingSoon from "@/components/app/ComingSoon";

export const instant = false;

export default function PlansPage() {
  return (
    <ComingSoon
      title="Paket dan kuota"
      subtitle="Paket"
      description="Perbandingan paket (gratis, berbayar, tim) dan tombol upgrade akan muncul di sini. Sementara, kuota bulanan default 10 invoice."
      back={{ href: "/dashboard" }}
    />
  );
}
