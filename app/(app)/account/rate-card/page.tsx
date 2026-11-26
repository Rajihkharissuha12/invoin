import ComingSoon from "@/components/app/ComingSoon";

export const instant = false;

export default function Page() {
  return (
    <ComingSoon
      title="Account Rate-card"
      back={{ href: "/account" }}
    />
  );
}
