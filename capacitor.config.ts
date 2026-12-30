import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ph.jeffs.linis',
  appName: 'Linis',
  webDir: 'dist',
  backgroundColor: '#F6F5F0',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  ios: {
    backgroundColor: '#F6F5F0',
    contentInset: 'never',
  },
  android: {
    backgroundColor: '#F6F5F0',
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
      resetWhenUpdate: true,
      statsUrl: '',
      channelUrl: '',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#0F8A78',
    },
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DEFAULT',
    },
  },
};

export default config;
