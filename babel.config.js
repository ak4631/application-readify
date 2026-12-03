module.exports = api => ({
  presets: ['module:@react-native/babel-preset'],
  plugins: api.env('test')
    ? []
    : [
        [
          'module:react-native-dotenv',
          {
            moduleName: '@env',
            path: '.env',
            safe: false,
            allowUndefined: true,
            allowlist: [
              'LOCATIONIQ_PUBLIC_KEY',
              'API_BASE_URL',
            ],
          },
        ],
      ],
});
