import { useState, useEffect } from "react";

export interface WindowSizeProp {
  windowSize?: string;
}

const getBreakPoint = (
  windowWidth: number
): "sm" | "md" | "lg" | "xl" | "xxl" | undefined => {
  if (windowWidth) {
    if (windowWidth < 767) return "sm";
    else if (windowWidth < 991) return "md";
    else if (windowWidth < 1199) return "lg";
    else if (windowWidth < 1440) return "xl";
    else return "xxl";
  }
  return undefined;
};

const useWindowSize = () => {
  const isWindowClient = typeof window === "object";

  const [windowSize, setWindowSize] = useState(
    isWindowClient ? getBreakPoint(window.innerWidth) : undefined
  );

  useEffect(() => {
    const setSize = () => {
      setWindowSize(getBreakPoint(window.innerWidth));
    };

    if (isWindowClient) {
      window.addEventListener("resize", setSize);
      return () => window.removeEventListener("resize", setSize);
    }
  }, [isWindowClient]);

  return windowSize; // returns "sm" | "md" | "lg" | "xl" | "xxl"
};

export default useWindowSize;