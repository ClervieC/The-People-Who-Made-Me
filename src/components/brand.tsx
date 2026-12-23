import Image from "next/image";
import mark from "@/assets/mark.webp";

/** The small logo and the title, for page headers. */
export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <Image src={mark} alt="" width={44} height={44} className="size-11 shrink-0" />
      <span className="font-display text-[1.05rem] font-semibold leading-tight sm:text-xl">The People <br className="sm:hidden" />Who Made Me</span>
    </span>
  );
}
