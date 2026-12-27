"use client";

const FILE = {
  home: "/v2/icons/home.svg",
  work: "/v2/icons/work.svg",
  projects: "/v2/icons/projects.svg",
  toolbox: "/v2/icons/toolbox.svg",
  thoughts: "/v2/icons/thoughts.svg",
  connect: "/v2/icons/hello.svg",
};

type Props = {
  name: keyof typeof FILE;
  size?: number;
};

export default function SectionIcon({ name, size = 72 }: Props) {
  const url = FILE[name];
  return (
    <div
      style={{
        width: size,
        height: size,
        WebkitMaskImage: `url('${url}')`,
        maskImage: `url('${url}')`,
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        backgroundColor: "var(--accent)",
      }}
    />
  );
}
