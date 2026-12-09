import { useEffect, useState } from 'react';

export interface ViewportInfo {
  width: number;
  height: number;
  isUnfolded: boolean; // >= 720px (Galaxy Z Fold 7 unfolded / tablet / PC)
  isCover: boolean;    // < 720px (Galaxy Z Fold 7 cover screen / mobile)
}

export function useViewport(): ViewportInfo {
  const [size, setSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const onResize = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isUnfolded = size.width >= 720;
  return {
    width: size.width,
    height: size.height,
    isUnfolded,
    isCover: !isUnfolded,
  };
}
