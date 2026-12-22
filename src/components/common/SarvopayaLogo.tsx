import React from 'react';

interface LogoProps {
  className?: string;
  variant?: 'full' | 'mark' | 'horizontal';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const markHeights = { sm: 28, md: 36, lg: 48, xl: 60 };

const MarkOnly: React.FC<{ size: keyof typeof markHeights }> = ({ size }) => (
  <svg
    width={markHeights[size] * (100 / 142)}
    height={markHeights[size]}
    viewBox="0 0 100 142"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
    aria-label="Sarvopaya Brand Mark"
  >
    <path
      d="M 0 71 L 0 38 C 0 16 16 0 38 0 C 62 0 85 8 100 0 C 72 15 50 40 50 71 L 0 71 Z"
      fill="#0D0E12"
    />
    <path
      d="M 50 71 L 100 71 L 100 104 C 100 126 84 142 62 142 C 38 142 15 134 0 142 C 28 127 50 102 50 71 Z"
      fill="#0D0E12"
    />
    <circle cx="79.2" cy="44.2" r="14.2" fill="#E52D2D" />
    <g stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.95">
      <line x1="73.5" y1="36.5" x2="73.5" y2="38.5" />
      <line x1="73.5" y1="38.5" x2="77.8" y2="40" />
      <line x1="77.8" y1="40" x2="79.5" y2="43.8" />
      <line x1="77.8" y1="40" x2="70.5" y2="49.5" />
      <line x1="70.5" y1="49.5" x2="77" y2="51.8" />
      <line x1="77" y1="51.8" x2="79.5" y2="43.8" />
      <line x1="70.5" y1="49.5" x2="72.8" y2="53.5" />
      <line x1="77" y1="51.8" x2="78" y2="54.5" />
      <line x1="77.8" y1="40" x2="84.6" y2="41.5" />
      <line x1="84.6" y1="37.5" x2="86.8" y2="42.5" />
      <line x1="86.8" y1="42.5" x2="84.6" y2="47.8" />
      <line x1="84.6" y1="41.5" x2="88.2" y2="43" />
      <line x1="86.8" y1="42.5" x2="85" y2="46.5" />
    </g>
    <circle cx="73.5" cy="36.5" r="0.75" fill="#FFFFFF" />
    <circle cx="73.5" cy="38.5" r="0.65" fill="#FFFFFF" />
    <circle cx="77.8" cy="40" r="0.8" fill="#FFFFFF" />
    <circle cx="79.5" cy="43.8" r="0.8" fill="#FFFFFF" />
    <circle cx="70.5" cy="49.5" r="0.8" fill="#FFFFFF" />
    <circle cx="77" cy="51.8" r="0.8" fill="#FFFFFF" />
    <circle cx="72.8" cy="53.5" r="0.7" fill="#FFFFFF" />
    <circle cx="78" cy="54.5" r="0.7" fill="#FFFFFF" />
    <circle cx="84.6" cy="37.5" r="0.8" fill="#FFFFFF" />
    <circle cx="86.8" cy="42.5" r="0.9" fill="#FFFFFF" />
    <circle cx="88.2" cy="43" r="0.75" fill="#FFFFFF" />
    <circle cx="84.6" cy="47.8" r="0.8" fill="#FFFFFF" />
    <circle cx="85" cy="46.5" r="0.65" fill="#FFFFFF" />
  </svg>
);

const logoHeights = { sm: 32, md: 40, lg: 52, xl: 64 };

export const SarvopayaLogo: React.FC<LogoProps> = ({
  className = '',
  variant = 'full',
  size = 'md',
}) => {
  if (variant === 'mark') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <MarkOnly size={size} />
      </div>
    );
  }

  return (
    <img
      src="/logo.webp"
      alt="STON Sales CRM"
      height={logoHeights[size]}
      className={`object-contain select-none ${className}`}
      style={{ height: logoHeights[size], width: 'auto' }}
    />
  );
};
