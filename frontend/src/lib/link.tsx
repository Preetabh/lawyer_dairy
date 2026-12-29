import React from 'react';
import { isInternalHref, navigate } from '@/lib/navigation';

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
}

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
  ({ href, prefetch: _prefetch, replace, scroll, onClick, ...rest }, ref) => {
    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (onClick) onClick(e);
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.shiftKey ||
        rest.target === '_blank' ||
        rest.download !== undefined
      ) {
        return;
      }

      if (isInternalHref(href)) {
        e.preventDefault();
        navigate(href, { replace, scroll });
      }
    };

    return <a ref={ref} href={href} onClick={handleClick} {...rest} />;
  }
);

Link.displayName = 'Link';

export default Link;
