import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Banknote,
  BarChart3,
  Bell,
  Bluetooth,
  Bot,
  Box,
  Briefcase,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  CornerUpLeft,
  CreditCard,
  Currency,
  DollarSign,
  Download,
  Edit,
  Eye,
  EyeOff,
  FileText,
  FileX,
  Filter,
  Globe,
  HelpCircle,
  Info,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Package,
  Pencil,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Scan,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  Tag,
  Target,
  ThumbsUp,
  Timer,
  TrendingDown,
  TrendingUp,
  Truck,
  Unlock,
  Upload,
  User,
  UserPlus,
  UserX,
  Users,
  Warehouse,
  X,
  XCircle,
} from 'lucide-react';
import {
  FaAmazon,
  FaAndroid,
  FaApple,
  FaAws,
  FaBitbucket,
  FaCcAmex,
  FaCcDiscover,
  FaCcMastercard,
  FaCcVisa,
  FaDiscord,
  FaDocker,
  FaEbay,
  FaFacebook,
  FaGithub,
  FaGitlab,
  FaGoogle,
  FaImage,
  FaInstagram,
  FaLine,
  FaLinkedin,
  FaLinux,
  FaLink,
  FaMapLocationDot,
  FaMicrosoft,
  FaPaypal,
  FaPinterest,
  FaReddit,
  FaShopify,
  FaSkype,
  FaSlack,
  FaSnapchat,
  FaTelegram,
  FaTwitter,
  FaUbuntu,
  FaUser,
  FaViber,
  FaWeixin,
  FaWhatsapp,
  FaWindows,
  FaWordpress,
  FaYoutube,
} from 'react-icons/fa6';
import {
  SiStripe,
  SiTiktok,
  SiZoom,
} from 'react-icons/si';

const LazadaIcon: React.FC<any> = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M12 2L2 7l10 5 10-5-10-5zm0 9l2-1 2 1-2 1-2-1zm0 2l-5-2.5-5 2.5L12 18l10-5-5-2.5-5 2.5z" />
  </svg>
);

const ShopeeIcon: React.FC<any> = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M17.9 8.2c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-1.8c-.3 0-.5.2-.5.5v.8c0 .3.2.5.5.5h1.8c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-5.3c-1.8 0-3.2-1.4-3.2-3.2V8.9c0-.3.2-.5.5-.5h5.3c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2H9.8c-.3 0-.5.2-.5.5v1.6c0 .3.2.5.5.5h3.2c.3 0 .5-.2.5-.5v-.8c0-.3-.2-.5-.5-.5H9.8c-.1 0-.2-.1-.2-.2V8.9c0-.1.1-.2.2-.2h8.1zM6 3h12c1.7 0 3 1.3 3 3v12c0 1.7-1.3 3-3 3H6c-1.7 0-3-1.3-3-3V6c0-1.7 1.3-3 3-3z" />
    <path d="M14.9 16.5l-2-3.5-2 3.5c-.3.6-1 .8-1.6.5-.6-.3-.8-1-.5-1.6l2.5-4.4c.3-.6 1-.8 1.6-.5.2.1.4.3.5.5l2.5 4.4c.3.6.1 1.3-.5 1.6-.2.1-.4.2-.5.2-.4 0-.8-.2-1-.5z" />
  </svg>
);

// Define the icon sets
const brandIcons = {
  FaAmazon,
  FaAndroid,
  FaApple,
  FaAws,
  FaBitbucket,
  FaCcAmex,
  FaCcDiscover,
  FaCcMastercard,
  FaCcVisa,
  FaDiscord,
  FaDocker,
  FaEbay,
  FaFacebook,
  FaGithub,
  FaGitlab,
  FaGoogle,
  FaImage,
  FaInstagram,
  FaLine,
  FaLinkedin,
  FaLinux,
  FaLink,
  FaMapLocationDot,
  FaMicrosoft,
  FaPaypal,
  FaPinterest,
  FaReddit,
  FaShopify,
  FaSkype,
  FaSlack,
  FaSnapchat,
  FaTelegram,
  FaTwitter,
  FaUbuntu,
  FaUser,
  FaViber,
  FaWeixin,
  FaWhatsapp,
  FaWindows,
  FaWordpress,
  FaYoutube,
  SiLazada: LazadaIcon,
  SiShopee: ShopeeIcon,
  SiStripe,
  SiTiktok,
  SiZoom,
};

const lucideIcons = {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Banknote,
  BarChart3,
  Bell,
  Bluetooth,
  Bot,
  Box,
  Briefcase,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  CornerUpLeft,
  CreditCard,
  Currency,
  DollarSign,
  Download,
  Edit,
  Eye,
  EyeOff,
  FileText,
  FileX,
  Filter,
  Globe,
  HelpCircle,
  Info,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Package,
  Pencil,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Scan,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  Tag,
  Target,
  ThumbsUp,
  Timer,
  TrendingDown,
  TrendingUp,
  Truck,
  Unlock,
  Upload,
  User,
  UserPlus,
  UserX,
  Users,
  Warehouse,
  X,
  XCircle,
};

const iconSets = {
  lucide: lucideIcons,
  brand: brandIcons,
};

// Define the type for our icon component
interface IconProps extends React.SVGProps<SVGSVGElement> {
  name: string;
  size?: number | string;
  color?: string;
  className?: string;
}

const directIconAliases: Record<string, React.ComponentType<any>> = {
  FaFacebook,
  FaInstagram,
  FaTiktok: SiTiktok,
  SiTiktok,
  FaWhatsapp,
  FaLine,
  FaWeixin,
  FaYoutube,
  FaTwitter,
  FaLinkedin,
  FaPinterest,
  FaSnapchat,
  FaDiscord,
  FaTelegram,
  FaViber,
  SiShopee: ShopeeIcon,
  SiLazada: LazadaIcon,
  FaAmazon,
  FaEbay,
  FaGlobe: Globe,
  FaEnvelope: Mail,
  FaPhone: Phone,
  FaMapMarkerAlt: MapPin,
  MdShoppingCart: ShoppingCart,
  BiStore: Store,
  FaLink,
  FaUser,
  FaShoppingCart: ShoppingCart,
  FaSignInAlt: LogIn,
  FaMapPin: MapPin,
  FaImage,
  FaComment: MessageCircle,
};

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
  'user-group': { set: 'lucide', name: 'Users' },
  'shield-check': { set: 'lucide', name: 'ShieldCheck' },
  'globe': { set: 'lucide', name: 'Globe' },
  'sparkles': { set: 'lucide', name: 'Sparkles' },
  'truck': { set: 'lucide', name: 'Truck' },
  'check-circle': { set: 'lucide', name: 'CheckCircle' },
  'check': { set: 'lucide', name: 'Check' },
  'cash': { set: 'lucide', name: 'Banknote' },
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
  'mail': { set: 'lucide', name: 'Mail' },
  
  // Time & Calendar
  'calendar': { set: 'lucide', name: 'Calendar' },
  'timer': { set: 'lucide', name: 'Timer' },
  
  // Social Media & Brands
  'facebook': { set: 'brand', name: 'FaFacebook' },
  'twitter': { set: 'brand', name: 'FaTwitter' },
  'instagram': { set: 'brand', name: 'FaInstagram' },
  'linkedin': { set: 'brand', name: 'FaLinkedin' },
  'youtube': { set: 'brand', name: 'FaYoutube' },
  'tiktok': { set: 'brand', name: 'SiTiktok' },
  'whatsapp': { set: 'brand', name: 'FaWhatsapp' },
  'telegram': { set: 'brand', name: 'FaTelegram' },
  'snapchat': { set: 'brand', name: 'FaSnapchat' },
  'pinterest': { set: 'brand', name: 'FaPinterest' },
  'reddit': { set: 'brand', name: 'FaReddit' },
  'discord': { set: 'brand', name: 'FaDiscord' },
  'github': { set: 'brand', name: 'FaGithub' },
  'gitlab': { set: 'brand', name: 'FaGitlab' },
  'bitbucket': { set: 'brand', name: 'FaBitbucket' },
  'slack': { set: 'brand', name: 'FaSlack' },
  'skype': { set: 'brand', name: 'FaSkype' },
  'zoom': { set: 'brand', name: 'SiZoom' },
  'microsoft': { set: 'brand', name: 'FaMicrosoft' },
  'google': { set: 'brand', name: 'FaGoogle' },
  'apple': { set: 'brand', name: 'FaApple' },
  'android': { set: 'brand', name: 'FaAndroid' },
  'windows': { set: 'brand', name: 'FaWindows' },
  'linux': { set: 'brand', name: 'FaLinux' },
  'ubuntu': { set: 'brand', name: 'FaUbuntu' },
  'docker': { set: 'brand', name: 'FaDocker' },
  'aws': { set: 'brand', name: 'FaAws' },
  'azure': { set: 'brand', name: 'FaMicrosoft' },
  'gcp': { set: 'brand', name: 'FaGoogle' },
  'heroku': { set: 'lucide', name: 'Globe' },
  'netlify': { set: 'lucide', name: 'Globe' },
  'vercel': { set: 'lucide', name: 'Globe' },
  'shopify': { set: 'brand', name: 'FaShopify' },
  'woocommerce': { set: 'brand', name: 'FaWordpress' },
  'stripe': { set: 'brand', name: 'SiStripe' },
  'paypal': { set: 'brand', name: 'FaPaypal' },
  'visa': { set: 'brand', name: 'FaCcVisa' },
  'mastercard': { set: 'brand', name: 'FaCcMastercard' },
  'amex': { set: 'brand', name: 'FaCcAmex' },
  'discover': { set: 'brand', name: 'FaCcDiscover' },
  'lazada': { set: 'brand', name: 'SiLazada' },
  'shopee': { set: 'brand', name: 'SiShopee' },
  'line': { set: 'brand', name: 'FaLine' },
  'wechat': { set: 'brand', name: 'FaWeixin' },
  'viber': { set: 'brand', name: 'FaViber' },
  
  // Additional icons used in the app
  'trash': { set: 'lucide', name: 'Trash2' },
  'trash-2': { set: 'lucide', name: 'Trash2' },
  'plus': { set: 'lucide', name: 'Plus' },
  'x': { set: 'lucide', name: 'X' },
  'x-circle': { set: 'lucide', name: 'XCircle' },
  'alert-triangle': { set: 'lucide', name: 'AlertTriangle' },
  'exclamation-triangle': { set: 'lucide', name: 'AlertTriangle' },
  'clock': { set: 'lucide', name: 'Clock' },
  'corner-up-left': { set: 'lucide', name: 'CornerUpLeft' },
  'file-x': { set: 'lucide', name: 'FileX' },
  'map-pin': { set: 'lucide', name: 'MapPin' },
  'package': { set: 'lucide', name: 'Package' },
  'pencil': { set: 'lucide', name: 'Pencil' },
  'refresh-cw': { set: 'lucide', name: 'RefreshCw' },
  'shopping-cart': { set: 'lucide', name: 'ShoppingCart' },
  'more-horizontal': { set: 'lucide', name: 'MoreHorizontal' },
  'bluetooth': { set: 'lucide', name: 'Bluetooth' },
  'grid-3x3': { set: 'lucide', name: 'LayoutGrid' },
  'cube': { set: 'lucide', name: 'Box' },
  'user': { set: 'lucide', name: 'User' },
  'user-plus': { set: 'lucide', name: 'UserPlus' },
  'user-x': { set: 'lucide', name: 'UserX' },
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
  
  if (iconName && directIconAliases[iconName]) {
    const IconComponent = directIconAliases[iconName];
    return (
      <IconComponent
        size={size}
        color={color}
        className={className}
      />
    );
  }

  if (iconName && lucideIcons[iconName as keyof typeof lucideIcons]) {
    const IconComponent = lucideIcons[iconName as keyof typeof lucideIcons] as React.ComponentType<any>;
    return (
      <IconComponent
        size={size}
        color={color}
        className={className}
      />
    );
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
