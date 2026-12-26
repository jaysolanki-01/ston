import React from 'react';

interface LogoProps {
  className?: string;
  /** full / horizontal: the STON wordmark. mark: just the S symbol (for the collapsed sidebar). */
  variant?: 'full' | 'mark' | 'horizontal';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const logoHeights = { sm: 32, md: 40, lg: 52, xl: 64 };
const markHeights = { sm: 32, md: 40, lg: 52, xl: 64 };

export const Logo: React.FC<LogoProps> = ({ className = '', variant = 'full', size = 'md' }) => {
  if (variant === 'mark') {
    return (
      <img
        src="/logo-mark.webp"
        alt="STON"
        width={markHeights[size]}
        height={markHeights[size]}
        className={`object-contain select-none shrink-0 ${className}`}
        style={{ height: markHeights[size], width: markHeights[size] }}
      />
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
