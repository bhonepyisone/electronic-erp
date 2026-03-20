import React from 'react';
// Import Lucide icons
import * as LucideIcons from 'lucide-react';
// Import React Icons (for brand icons)
import * as FaIcons from 'react-icons/fa6';
import * as SiIcons from 'react-icons/si';

// Define the icon sets
const iconSets = {
  lucide: LucideIcons,
  fa: FaIcons,
  si: SiIcons,
};

// Define the type for our icon component
interface IconProps extends React.SVGProps<SVGSVGElement> {
  name: string;
  size?: number | string;
  color?: string;
  className?: string;
}

// Create a mapping for commonly used icons to make it easier to use
const iconMap: Record<string, { set: keyof typeof iconSets; name: string }> = {
  // Navigation & UI
  'dashboard': { set: 'lucide', name: 'LayoutDashboard' },
  'inventory': { set: 'lucide', name: 'Package' },
  'pos': { set: 'lucide', name: 'ShoppingCart' },
  'financials': { set: 'lucide', name: 'BarChart3' },
  'crm': { set: 'lucide', name: 'Users' },
  'dm': { set: 'lucide', name: 'MessageCircle' },
  'task': { set: 'lucide', name: 'CheckCircle' },
  'userManagement': { set: 'lucide', name: 'User' },
  'settings': { set: 'lucide', name: 'Settings' },
  'aftersales': { set: 'lucide', name: 'ShieldCheck' },
  'audit': { set: 'lucide', name: 'FileText' },
  'credit': { set: 'lucide', name: 'CreditCard' },
  'track': { set: 'lucide', name: 'Truck' },
  'stockControl': { set: 'lucide', name: 'Warehouse' },
  'hrm': { set: 'lucide', name: 'Briefcase' },
  
  // Actions
  'add': { set: 'lucide', name: 'Plus' },
  'edit': { set: 'lucide', name: 'Edit' },
  'delete': { set: 'lucide', name: 'Trash2' },
  'save': { set: 'lucide', name: 'Save' },
  'cancel': { set: 'lucide', name: 'X' },
  'search': { set: 'lucide', name: 'Search' },
  'filter': { set: 'lucide', name: 'Filter' },
  'sort': { set: 'lucide', name: 'ArrowUpDown' },
  'download': { set: 'lucide', name: 'Download' },
  'upload': { set: 'lucide', name: 'Upload' },
  'print': { set: 'lucide', name: 'Printer' },
  'refresh': { set: 'lucide', name: 'RefreshCw' },
  'close': { set: 'lucide', name: 'X' },
  'menu': { set: 'lucide', name: 'Menu' },
  'chevron-left': { set: 'lucide', name: 'ChevronLeft' },
  'chevron-right': { set: 'lucide', name: 'ChevronRight' },
  'chevron-up': { set: 'lucide', name: 'ChevronUp' },
  'chevron-down': { set: 'lucide', name: 'ChevronDown' },
  'arrow-left': { set: 'lucide', name: 'ArrowLeft' },
  'arrow-right': { set: 'lucide', name: 'ArrowRight' },
  'more': { set: 'lucide', name: 'MoreHorizontal' },
  
  // Status & Indicators
  'success': { set: 'lucide', name: 'CheckCircle' },
  'warning': { set: 'lucide', name: 'AlertTriangle' },
  'error': { set: 'lucide', name: 'XCircle' },
  'info': { set: 'lucide', name: 'Info' },
  'help': { set: 'lucide', name: 'HelpCircle' },
  'lock': { set: 'lucide', name: 'Lock' },
  'unlock': { set: 'lucide', name: 'Unlock' },
  'eye': { set: 'lucide', name: 'Eye' },
  'eye-off': { set: 'lucide', name: 'EyeOff' },
  
  // Business & Commerce
  'product': { set: 'lucide', name: 'Box' },
  'customer': { set: 'lucide', name: 'User' },
  'supplier': { set: 'lucide', name: 'Truck' },
  'order': { set: 'lucide', name: 'ShoppingBag' },
  'invoice': { set: 'lucide', name: 'FileText' },
  'payment': { set: 'lucide', name: 'DollarSign' },
  'expense': { set: 'lucide', name: 'Receipt' },
  'profit': { set: 'lucide', name: 'TrendingUp' },
  'loss': { set: 'lucide', name: 'TrendingDown' },
  'notification': { set: 'lucide', name: 'Bell' },
  'logout': { set: 'lucide', name: 'LogOut' },
  'banknote': { set: 'lucide', name: 'Banknote' },
  'chart-bar': { set: 'lucide', name: 'BarChart3' },
  'exclamation': { set: 'lucide', name: 'AlertTriangle' },
  'clipboard-list': { set: 'lucide', name: 'ClipboardList' },
  'trending-up': { set: 'lucide', name: 'TrendingUp' },
  'target': { set: 'lucide', name: 'Target' },
  'bell': { set: 'lucide', name: 'Bell' },
  'users': { set: 'lucide', name: 'Users' },
  'user-group': { set: 'lucide', name: 'UserGroup' },
  'shield-check': { set: 'lucide', name: 'ShieldCheck' },
  'globe': { set: 'lucide', name: 'Globe' },
  'sparkles': { set: 'lucide', name: 'Sparkles' },
  'truck': { set: 'lucide', name: 'Truck' },
  'check-circle': { set: 'lucide', name: 'CheckCircle' },
  'cash': { set: 'lucide', name: 'Cash' },
  'tag': { set: 'lucide', name: 'Tag' },
  'megaphone': { set: 'lucide', name: 'Megaphone' },
  'printer': { set: 'lucide', name: 'Printer' },
  'archive': { set: 'lucide', name: 'Archive' },
  'currency-dollar': { set: 'lucide', name: 'Currency' },
  'thumbs-up': { set: 'lucide', name: 'ThumbsUp' },
  'exclamation-circle': { set: 'lucide', name: 'AlertCircle' },
  'sun': { set: 'lucide', name: 'Sun' },
  'moon': { set: 'lucide', name: 'Moon' },
  'message-circle': { set: 'lucide', name: 'MessageCircle' },
'scan': { set: 'lucide', name: 'Scan' },
  'file-text': { set: 'lucide', name: 'FileText' },
  'image': { set: 'lucide', name: 'Image' },
  'layout-dashboard': { set: 'lucide', name: 'LayoutDashboard' },
  'ai': { set: 'lucide', name: 'Bot' },
  'robot': { set: 'lucide', name: 'Bot' },
  'chat': { set: 'lucide', name: 'MessageCircle' },

  // Communication
  'email': { set: 'lucide', name: 'Mail' },
  'phone': { set: 'lucide', name: 'Phone' },
  'location': { set: 'lucide', name: 'MapPin' },
  'website': { set: 'lucide', name: 'Globe' },
  'send': { set: 'lucide', name: 'Send' },
  
  // Time & Calendar
  'calendar': { set: 'lucide', name: 'Calendar' },
  'timer': { set: 'lucide', name: 'Timer' },
  
  // Social Media & Brands
  'facebook': { set: 'fa', name: 'FaFacebook' },
  'twitter': { set: 'fa', name: 'FaTwitter' },
  'instagram': { set: 'fa', name: 'FaInstagram' },
  'linkedin': { set: 'fa', name: 'FaLinkedin' },
  'youtube': { set: 'fa', name: 'FaYoutube' },
  'tiktok': { set: 'si', name: 'SiTiktok' },
  'whatsapp': { set: 'fa', name: 'FaWhatsapp' },
  'telegram': { set: 'fa', name: 'FaTelegram' },
  'snapchat': { set: 'fa', name: 'FaSnapchat' },
  'pinterest': { set: 'fa', name: 'FaPinterest' },
  'reddit': { set: 'fa', name: 'FaReddit' },
  'discord': { set: 'fa', name: 'FaDiscord' },
  'github': { set: 'fa', name: 'FaGithub' },
  'gitlab': { set: 'fa', name: 'FaGitlab' },
  'bitbucket': { set: 'fa', name: 'FaBitbucket' },
  'slack': { set: 'fa', name: 'FaSlack' },
  'skype': { set: 'fa', name: 'FaSkype' },
  'zoom': { set: 'si', name: 'SiZoom' },
  'microsoft': { set: 'fa', name: 'FaMicrosoft' },
  'google': { set: 'fa', name: 'FaGoogle' },
  'apple': { set: 'fa', name: 'FaApple' },
  'android': { set: 'fa', name: 'FaAndroid' },
  'windows': { set: 'fa', name: 'FaWindows' },
  'linux': { set: 'fa', name: 'FaLinux' },
  'ubuntu': { set: 'fa', name: 'FaUbuntu' },
  'docker': { set: 'fa', name: 'FaDocker' },
  'aws': { set: 'fa', name: 'FaAws' },
  'azure': { set: 'fa', name: 'FaMicrosoftAzure' },
  'gcp': { set: 'fa', name: 'FaGoogleCloud' },
  'heroku': { set: 'si', name: 'SiHeroku' },
  'netlify': { set: 'si', name: 'SiNetlify' },
  'vercel': { set: 'si', name: 'SiVercel' },
  'shopify': { set: 'fa', name: 'FaShopify' },
  'woocommerce': { set: 'fa', name: 'FaWordpress' },
  'stripe': { set: 'fa', name: 'FaStripe' },
  'paypal': { set: 'fa', name: 'FaPaypal' },
  'visa': { set: 'fa', name: 'FaCcVisa' },
  'mastercard': { set: 'fa', name: 'FaCcMastercard' },
  'amex': { set: 'fa', name: 'FaCcAmex' },
  'discover': { set: 'fa', name: 'FaCcDiscover' },
  'lazada': { set: 'si', name: 'SiLazada' },
  'shopee': { set: 'si', name: 'SiShopee' },
  'line': { set: 'fa', name: 'FaLine' },
  'wechat': { set: 'fa', name: 'FaWeixin' },
  'viber': { set: 'fa', name: 'FaViber' },
  
  // Additional icons used in the app
  'trash': { set: 'lucide', name: 'Trash2' },
  'trash-2': { set: 'lucide', name: 'Trash2' },
  'plus': { set: 'lucide', name: 'Plus' },
  'x': { set: 'lucide', name: 'X' },
  'x-circle': { set: 'lucide', name: 'XCircle' },
  'alert-triangle': { set: 'lucide', name: 'AlertTriangle' },
  'clock': { set: 'lucide', name: 'Clock' },
  'map-pin': { set: 'lucide', name: 'MapPin' },
  'shopping-cart': { set: 'lucide', name: 'ShoppingCart' },
  'more-horizontal': { set: 'lucide', name: 'MoreHorizontal' },
  'bluetooth': { set: 'lucide', name: 'Bluetooth' },
  'grid-3x3': { set: 'lucide', name: 'LayoutGrid' },
  'cube': { set: 'lucide', name: 'Box' },
  'user': { set: 'lucide', name: 'User' },
};

// Main Icon component
const Icon: React.FC<IconProps> = ({ 
  name, 
  size = 20, 
  color, 
  className = '',
  ...props 
}) => {
  // Ensure name is a valid string
  const iconName = typeof name === 'string' ? name : '';
  
  // Check if we have a mapped icon
  if (iconMap[iconName]) {
    const { set, name: mappedName } = iconMap[iconName];
    const IconComponent = iconSets[set][mappedName];
    
    if (IconComponent) {
      return (
        <IconComponent
          size={size}
          color={color}
          className={className}
        />
      );
    }
  }
  
  // If no mapped icon found, try to find it directly
  for (const setKey in iconSets) {
    const set = iconSets[setKey as keyof typeof iconSets];
    if (iconName && set[iconName]) {
      const IconComponent = set[iconName];
      return (
        <IconComponent
          size={size}
          color={color}
          className={className}
        />
      );
    }
  }
  
  // Fallback to a simple square if icon not found
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    </svg>
  );
};

export default Icon;