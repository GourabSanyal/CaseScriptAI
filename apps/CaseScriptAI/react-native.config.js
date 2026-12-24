module.exports = {
  dependencies: {
    // JS-only Clerk (useSSO). Native ClerkKit needs Swift 6.2+ / newer Xcode.
    '@clerk/expo': {
      platforms: {
        ios: null,
        android: null,
      },
    },
  },
};
