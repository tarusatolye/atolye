import React from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";

interface Props {
  theme: string;
  lang: "tr" | "en";
}

export const CizimPanel: React.FC<Props> = ({ theme, lang }) => {
  const isLight = theme === "modern" || theme === "krem" || theme === "sand";
  return (
    <div className="at-excalidraw-wrap">
      <Excalidraw
        theme={isLight ? "light" : "dark"}
        langCode={lang === "en" ? "en" : "tr-TR"}
      />
    </div>
  );
};
