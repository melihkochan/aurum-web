import React, { useEffect, useState } from 'react';
import { useSpring } from 'motion/react';

interface AnimatedNumberProps {
  valueMinor: number;
  decimals?: boolean;
  signed?: boolean;
  hidden?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function AnimatedNumber({
  valueMinor,
  decimals = false,
  signed = false,
  hidden = false,
  className = '',
  style,
}: AnimatedNumberProps) {
  const spring = useSpring(valueMinor, { stiffness: 120, damping: 20, mass: 0.8 });
  const [displayMinor, setDisplayMinor] = useState(valueMinor);

  useEffect(() => {
    spring.set(valueMinor);
  }, [spring, valueMinor]);

  useEffect(() => {
    const unsub = spring.on('change', (v) => {
      setDisplayMinor(Math.round(v));
    });
    return () => unsub();
  }, [spring]);

  if (hidden) {
    return (
      <span className={`tabular ${className}`} style={style}>
        ••••••
      </span>
    );
  }

  const neg = displayMinor < 0;
  const absTl = Math.abs(displayMinor) / 100;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(absTl);
  const sign = neg ? '-' : signed && displayMinor > 0 ? '+' : '';

  return (
    <span className={`tabular ${className}`} style={style}>
      {`${sign}₺${formatted}`}
    </span>
  );
}
