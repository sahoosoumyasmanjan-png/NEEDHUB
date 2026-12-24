import {
  BarChart3,
  BriefcaseBusiness,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  MapPin,
  MessageSquareWarning,
  Package,
  Settings,
  ShieldCheck,
  Star,
  Users,
  Wrench,
} from 'lucide-react';

export const adminNavGroups = [
  {
    group: 'Overview',
    items: [
      { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true, description: 'Platform overview and key metrics' },
    ],
  },
  {
    group: 'Marketplace',
    items: [
      { label: 'Users', path: '/admin/users', icon: Users, description: 'Manage customer, provider, and admin accounts' },
      { label: 'Providers', path: '/admin/providers', icon: ShieldCheck, badgeKey: 'pendingProviders', description: 'Verify and review service providers' },
      { label: 'Listings', path: '/admin/listings', icon: Package, description: 'Moderate local product listings' },
      { label: 'Services', path: '/admin/services', icon: Wrench, description: 'Manage published provider services' },
      { label: 'Categories', path: '/admin/categories', icon: BriefcaseBusiness, description: 'Manage service categories' },
      { label: 'Locations', path: '/admin/locations', icon: MapPin, description: 'Odisha coverage and activity' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { label: 'Bookings', path: '/admin/bookings', icon: CalendarCheck, badgeKey: 'pendingBookings', description: 'Monitor bookings and statuses' },
      { label: 'Payments', path: '/admin/payments', icon: CreditCard, description: 'Transactions and revenue records' },
      { label: 'Reviews', path: '/admin/reviews', icon: Star, description: 'Moderate customer reviews' },
      { label: 'Complaints', path: '/admin/complaints', icon: MessageSquareWarning, badgeKey: 'openComplaints', description: 'Complaints, feedback, and enquiries' },
    ],
  },
  {
    group: 'Insights & System',
    items: [
      { label: 'Analytics', path: '/admin/analytics', icon: BarChart3, description: 'Revenue trends and platform reports' },
      { label: 'Settings', path: '/admin/settings', icon: Settings, description: 'Admin profile and system status' },
    ],
  },
];

export const adminNavItems = adminNavGroups.flatMap((section) => section.items);

export const legacyAdminSectionMap = {
  Overview: '/admin',
  Users: '/admin/users',
  'Provider Verifications': '/admin/providers',
  Listings: '/admin/listings',
  Services: '/admin/services',
  Bookings: '/admin/bookings',
  Payments: '/admin/payments',
  Reviews: '/admin/reviews',
  Categories: '/admin/categories',
  Locations: '/admin/locations',
  Complaints: '/admin/complaints',
  'Feedback Moderation': '/admin/complaints?tab=feedback',
  'Contact Messages': '/admin/complaints?tab=contact',
  Analytics: '/admin/analytics',
  Profile: '/admin/settings',
  'Profile Settings': '/admin/settings',
  Settings: '/admin/settings',
};

export const quickSearchTargets = [
  { label: 'Search Users', path: '/admin/users', param: 'search', icon: Users },
  { label: 'Search Providers', path: '/admin/providers', param: 'search', icon: ShieldCheck },
  { label: 'Search Listings', path: '/admin/listings', param: 'search', icon: Package },
  { label: 'Search Services', path: '/admin/services', param: 'search', icon: Wrench },
  { label: 'Search Payments', path: '/admin/payments', param: 'search', icon: CreditCard },
  { label: 'Search Bookings by Customer', path: '/admin/bookings', param: 'customer', icon: CalendarCheck },
];
