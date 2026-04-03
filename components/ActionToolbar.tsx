import React from 'react';
import { Button } from 'antd';
import HoverHint from './HoverHint';

interface ButtonConfig {
  id: string;
  label: string;
  icon?: React.ReactNode;
  style: 'primary' | 'secondary' | 'tertiary';
  onClick: () => void;
  disabled?: boolean;
}

interface ActionToolbarProps {
  buttons: ButtonConfig[];
  className?: string;
}

const ActionToolbar: React.FC<ActionToolbarProps> = ({ 
  buttons,
  className = ''
}) => {


  return (
    <div className={`flex flex-wrap items-center gap-2 w-full sm:w-auto ${className}`}>
      {buttons.map(button => {
        let type = 'default';
        let danger = false;
        
        switch (button.style) {
          case 'primary':
            type = 'primary';
            break;
          case 'secondary':
            type = 'default';
            break;
          case 'tertiary':
            type = 'link';
            break;
          default:
            type = 'default';
        }
        
        if (button.label.toLowerCase().includes('delete') || button.label.toLowerCase().includes('remove')) {
          danger = true;
        }
        
        return (
          <HoverHint key={button.id} label={button.label}>
            <Button
              type={type}
              danger={danger}
              onClick={button.onClick}
              disabled={button.disabled}
              aria-label={button.label}
              title={button.label}
              className="!flex !h-8 !w-8 !min-w-0 !items-center !justify-center !rounded-lg !p-0"
            >
              {button.icon && <span className="flex items-center justify-center">{button.icon}</span>}
            </Button>
          </HoverHint>
        );
      })}
    </div>
  );
};

export default ActionToolbar;
