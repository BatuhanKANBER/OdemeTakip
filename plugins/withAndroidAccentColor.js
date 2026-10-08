const { AndroidConfig, withAndroidColors, withAndroidColorsNight, withAndroidStyles } = require('expo/config-plugins');

const COLOR_NAME = 'colorAccent';

/**
 * AppTheme'e gece moduna duyarlı `colorAccent` ekler. Tarih seçici diyaloğu,
 * metin seçim tutamaçları ve diğer yerel kontroller bu rengi kullanır.
 *
 * @type {import('expo/config-plugins').ConfigPlugin<{ light: string; dark: string }>}
 */
const withAndroidAccentColor = (config, { light, dark }) => {
  config = withAndroidColors(config, (modConfig) => {
    modConfig.modResults = AndroidConfig.Colors.assignColorValue(modConfig.modResults, {
      name: COLOR_NAME,
      value: light,
    });
    return modConfig;
  });

  config = withAndroidColorsNight(config, (modConfig) => {
    modConfig.modResults = AndroidConfig.Colors.assignColorValue(modConfig.modResults, {
      name: COLOR_NAME,
      value: dark,
    });
    return modConfig;
  });

  config = withAndroidStyles(config, (modConfig) => {
    modConfig.modResults = AndroidConfig.Styles.assignStylesValue(modConfig.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: COLOR_NAME,
      value: `@color/${COLOR_NAME}`,
    });
    return modConfig;
  });

  return config;
};

module.exports = withAndroidAccentColor;
