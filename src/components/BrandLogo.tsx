import React from 'react';

interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  isDark?: boolean;
  className?: string;
}

export const TerTerMarkSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 38,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    aria-hidden="true"
    fill="none"
    className={`shrink-0 ${className}`}
  >
    <path
      fill="currentColor"
      d="m20 0 5 5-5 5-5-5zm-8 8 5 5-5 5-5-5zm16 0 5 5-5 5-5-5zM4 16l5 5-5 5-4-5zm16-8 13 13-5 5-8-8-8 8-5-5zm16 8 4 5-4 5-5-5zM20 21l5 5-5 5-5-5zm-8 6 5 5-5 5-5-5zm16 0 5 5-5 5-5-5zm-8 5 5 4-5 4-5-4z"
    />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 38,
  showText = true,
  isDark = false,
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <TerTerMarkSvg
        size={size}
        className={isDark ? 'text-indigo-400' : 'text-[#a14d30]'}
      />
      {showText && (
        <span className="flex flex-col leading-none text-left max-[379px]:[header_&]:hidden">
          <span
            className={`text-base sm:text-lg font-bold tracking-tight font-display ${
              isDark ? 'text-white' : 'text-slate-950'
            }`}
          >
            Ter-Ter
          </span>
          <small
            className={`text-[10px] sm:text-[11px] font-semibold tracking-wide mt-0.5 ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            ተር ተር
          </small>
        </span>
      )}
    </span>
  );
};
