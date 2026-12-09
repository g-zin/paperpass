'use client';

import React from 'react';

interface PaperPassLogoProps {
  className?: string;
}

/**
 * Custom PaperPass emblem:
 * Layered 3-pass paper sheet with Keshav & Ganjali's 4-color highlighter strokes
 * (Rose = Question, Blue = Claim, Emerald = Evidence, Amber = Assumption).
 */
export function PaperPassLogo({ className = 'h-9 w-9' }: PaperPassLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle 3rd-pass back sheet */}
      <rect
        x="10"
        y="4"
        width="23"
        height="29"
        rx="4.5"
        fill="#E7E5E4"
        transform="rotate(5 21 18)"
      />
      {/* 2nd-pass middle sheet */}
      <rect
        x="8"
        y="5.5"
        width="23"
        height="29"
        rx="4.5"
        fill="#1C1917"
      />
      {/* Front paper sheet with folded corner */}
      <path
        d="M11 8.5C11 7.12 12.12 6 13.5 6H24.2L30 11.8V31.5C30 32.88 28.88 34 27.5 34H13.5C12.12 34 11 32.88 11 31.5V8.5Z"
        fill="#FFFDF9"
        stroke="#1C1917"
        strokeWidth="1.6"
      />
      {/* Folded corner */}
      <path
        d="M24 6V11.2C24 11.64 24.36 12 24.8 12H30"
        stroke="#1C1917"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 4-Color Keshav Highlighter Strokes */}
      <rect x="14.2" y="14.5" width="9.5" height="2.6" rx="1.3" fill="#E11D48" />
      <rect x="14.2" y="19.2" width="12.2" height="2.6" rx="1.3" fill="#2563EB" />
      <rect x="14.2" y="23.9" width="10.8" height="2.6" rx="1.3" fill="#059669" />
      <rect x="14.2" y="28.6" width="7.8" height="2.6" rx="1.3" fill="#D97706" />
    </svg>
  );
}
