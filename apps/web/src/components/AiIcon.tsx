import { AutoAwesome as AutoAwesomeIcon } from '@mui/icons-material';
import type { SvgIconProps } from '@mui/material';

export function AiIcon({ titleAccess = 'AI-powered', ...props }: SvgIconProps) {
  return <AutoAwesomeIcon titleAccess={titleAccess} {...props} />;
}
