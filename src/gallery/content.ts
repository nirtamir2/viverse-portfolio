export const exhibits = [
  { id: "about", title: "About me" },
  { id: "projects", title: "Selected projects" },
  { id: "skills", title: "Toolkit" },
  { id: "career", title: "Experience" },
  { id: "notes", title: "Writing & talks" },
  { id: "contact", title: "Get in touch" },
] as const;
export type ExhibitId = (typeof exhibits)[number]["id"];

// Content from ../blogs/nirtamir.com/src/pages/about.md and ../blogs/blog/src/data/projects.ts.
export const projects = [
  {
    title: "Winston Snores",
    kind: "3D EXPERIENCE",
    description:
      "A sleepy dog, soothing snores, and an animated 3D world built with React Three Fiber.",
    href: "https://winston-snores.nirtamir.com",
  },
  {
    title: "Pitkiyot",
    kind: "SOCIAL GAME",
    description:
      "A game of words, clues, and pantomime. Built for the joy of playing together.",
    href: "https://pitkiyot.nirtamir.com",
  },
  {
    title: "Leaf Story",
    kind: "INTERACTIVE STORY",
    description:
      "A small story about a leaf, told through animation and playful 3D transitions.",
    href: "https://leaf-story.nirtamir.com",
  },
  {
    title: "Router Explorer",
    kind: "DEVELOPER TOOL",
    description:
      "A VS Code extension that makes file-based routers easier to navigate.",
    href: "https://marketplace.visualstudio.com/items?itemName=NirTamir.router-explorer",
  },
  {
    title: "solid-wrap-balancer",
    kind: "OPEN SOURCE",
    description: "A tiny Solid.js component for better-balanced headings.",
    href: "https://github.com/nirtamir2/solid-wrap-balancer",
  },
  {
    title: "obsidian-slidev",
    kind: "KNOWLEDGE & TOOLS",
    description:
      "Bringing Slidev presentations into Obsidian, where the ideas begin.",
    href: "https://github.com/nirtamir2/obsidian-slidev",
  },
];
export const companies = [
  "Ofek 324",
  "Any.do",
  "CME Group",
  "Cycode",
  "YOULEAP",
  "Peaklight",
];
