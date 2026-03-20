import React from 'react';
import { Button } from 'antd';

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
          <Button
            key={button.id}
            type={type}
            danger={danger}
            onClick={button.onClick}
            disabled={button.disabled}
            className="flex-grow sm:flex-grow-0 flex items-center gap-2 whitespace-nowrap"
          >
            {button.icon && <span className="flex items-center">{button.icon}</span>}
            <span>{button.label}</span>
          </Button>
        );
      })}
    </div>
  );
};

export default ActionToolbar;