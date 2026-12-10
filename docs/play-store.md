# Google Play listing

What the publisher enters in the [Play Console](https://play.google.com/console) for the first
release of `dev.marshmail.mobile`, with the reason for each answer. The store texts and graphics live
in the standard fastlane layout (read by fastlane supply, Gradle Play Publisher and F-Droid), so
they can be pasted by hand now and uploaded by a tool later:

```text
fastlane/metadata/android/
  en-US/  title.txt  short_description.txt  full_description.txt  changelogs/1.txt
          images/icon.png  images/featureGraphic.png  images/phoneScreenshots/*.png
  pl-PL/  title.txt  short_description.txt  full_description.txt  changelogs/1.txt
```

`changelogs/<versionCode>.txt` is the "What's new" text of that bundle (`versionCode` in
`app.config.js`). The icon and the feature graphic are generated from `assets/icon.svg` by
`npm run gen:icons` (`scripts/gen-icons.mjs`); the graphics of `en-US` are used for every language.
The privacy policy is [`PRIVACY.md`](../PRIVACY.md).

Answers marked **publisher's declaration** are judgment calls: the publisher signs them, so read the
reasoning and the alternative before submitting.

## Status and remaining work

As of 3 December 2026 the materials in this repository are prepared, but **nothing has been
uploaded to Google Play** and no Play Console account has been used. The texts and graphics
(`fastlane/`), the answers below, `PRIVACY.md` and the About-screen link exist; the items below are
what is left. The checklist of publisher-only steps is at the end
([Not covered by the repository](#not-covered-by-the-repository)); this section adds the open
decisions and what to re-check.

**Open decisions (the publisher's call)**

- **Store name.** The listing title is "Marshmail: self-hosted mail" / "Marshmail: poczta
  self-hosted" (`fastlane/metadata/android/*/title.txt`), while the app label on the device is
  "Marshmail" (`name` in `app.config.js`). Keep both or align them.
- **Data safety declaration.** The conservative variant (mail content, files and so on declared as
  collected, not shared; recommended) or device IDs only. See
  [Judgment calls and the alternatives](#judgment-calls-and-the-alternatives).
- **Firebase at every start.** In a build with `google-services.json`, firebase-messaging appears
  to register with FCM at every app start even with notifications off (inferred from the library,
  not observed on the network); `PRIVACY.md` describes this current behaviour. The optional change
  (`firebase_messaging_auto_init_enabled=false`, a token only on opt-in) is not made because it
  touches push reliability.
- **Personal or organisation Play account.** A personal account needs a closed test with 12
  testers for 14 days before production access.

**Before submitting**

- Fill in the placeholders in `PRIVACY.md` (`<PUBLISHER NAME>`, `<CONTACT EMAIL>`,
  `<EFFECTIVE DATE>`). The in-app "Privacy policy" link (`PRIVACY_URL` in
  `src/screens/AboutScreen.tsx`) points at that file on GitHub `main`, so it works only once the
  file is pushed there.
- Provide the upload keystore (kept outside the repository) and the build variables:
  `MARSHMAIL_UPLOAD_KEYSTORE`, `MARSHMAIL_UPLOAD_KEYSTORE_PASSWORD`, optionally `MARSHMAIL_UPLOAD_KEY_ALIAS`;
  without `MARSHMAIL_GOOGLE_SERVICES_JSON` and `MARSHMAIL_EAS_PROJECT_ID` the build has no push
  (`scripts/build-aab.mjs`).
- Set up the public HTTPS demo server with a test mailbox for the reviewers
  ([App access](#app-access)); the review account must not need a second factor.
- No release bundle has been built since the About-screen change, the `expo-task-manager` native
  dependency and the notification buttons. Build again and compare the merged manifest's
  permissions with [Release manifest permissions](#release-manifest-permissions).
- The 16 KB page-size alignment of the native libraries was claimed, not verified.
- The screenshots and listing texts date from 26-27 November 2026, before the notification buttons:
  review them.
- `versionCode` must grow with every upload, with a matching
  `fastlane/metadata/android/*/changelogs/<versionCode>.txt`.
- The wordmark of the store graphics was rendered in Segoe UI Bold because the brand font Nunito
  was not installed where `npm run gen:icons` ran; regenerate with Nunito if that matters.

## Store listing

| Field             | Value                                                                | Why                                                                        |
| ----------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Default language  | English (United States), `en-US`; translation Polish, `pl-PL`        | the app's UI languages                                                     |
| App name          | `title.txt` (30 characters at most)                                  | the launcher name stays "Marshmail"; Play allows a longer store name       |
| Short description | `short_description.txt` (80 at most)                                 |                                                                            |
| Full description  | `full_description.txt` (4000 at most)                                | says in the first lines that the app needs the user's own Marshmail server |
| App or game       | App                                                                  |                                                                            |
| Free or paid      | Free                                                                 | no price, no in-app purchases (a free app cannot later be changed to paid) |
| Category          | Communication                                                        | a mail client                                                              |
| Contact e-mail    | `<CONTACT EMAIL>` (required, shown publicly)                         | the publisher's support address                                            |
| Website           | `https://github.com/marshmail/marshmail-mobile` (optional)           | the Marshmail repositories name no project website or domain               |
| Privacy policy    | `https://github.com/marshmail/marshmail-mobile/blob/main/PRIVACY.md` | public, versioned with the code; replace it if the project gets a website  |

The texts avoid ranking and price words ("best", "#1", "free", "new") and other companies'
trademarks, as Play's [metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842)
and [listing guidelines](https://support.google.com/googleplay/android-developer/answer/9866151)
ask; Google and Expo are named only as the services that deliver notifications.

### Graphics

| Asset                   | Requirement (Play)                                                                                                                                                                           | In the repository                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| App icon                | 512 × 512, 32-bit PNG with alpha, at most 1 MB; full square, Play applies the rounded mask                                                                                                   | `images/icon.png`: 512 × 512 RGBA, opaque white background, 7 KB |
| Feature graphic         | 1024 × 500, JPEG or 24-bit PNG without alpha                                                                                                                                                 | `images/featureGraphic.png`: 1024 × 500 RGB, 14 KB               |
| Phone screenshots       | 2 to 8, JPEG or 24-bit PNG without alpha, at most 8 MB each, each side 320–3840 px, longer side at most 2.3 × the shorter (keep 9:16); at least 4 at 1080 × 1920 or more for recommendations | `images/phoneScreenshots/`: 1080 × 1920                          |
| Tablet, TV, Wear, video | optional                                                                                                                                                                                     | none                                                             |

Source: [Add preview assets](https://support.google.com/googleplay/android-developer/answer/9866151).

## App content (Policy → App content)

### Privacy policy

`https://github.com/marshmail/marshmail-mobile/blob/main/PRIVACY.md`. Fill in `<PUBLISHER NAME>`,
`<CONTACT EMAIL>` and `<EFFECTIVE DATE>` in `PRIVACY.md` and push it to `main` first: the page must
be public and name the publisher. The app links the same URL from Settings → About the app →
Privacy policy.

### App access

**All or some functionality is restricted** – nothing works without signing in to a Marshmail
server. Add one set of instructions:

```text
Name: Demo Marshmail server

The app is a mail client for a self-hosted Marshmail server; it needs a server and a mailbox.
On the first screen ("Sign in"):
1. Server address: replace the prefilled "https://" with <DEMO SERVER URL>
   (for example https://demo.example.org; a missing scheme is completed with https://).
2. Email address: <TEST MAILBOX ADDRESS>
3. Password: <TEST MAILBOX PASSWORD>
4. Tap "Sign in". Below the server address the app shows "Marshmail · server <version>" once it reaches the server.
No other codes or steps are needed. The mailbox contains sample conversations; you may send mail
to <TEST MAILBOX ADDRESS> to see a new message arrive. New-mail notifications can be switched on in
Settings > General settings > Inbox notifications.
```

What the demo server must offer, as the code requires it:

- A public `https://` address with a certificate that Android trusts (the release build refuses
  `http://` and self-signed certificates); reachable from Google's review devices (no VPN, IP
  allowlist or basic auth in front of it), and kept up for the whole review and later re-reviews.
- marshmail-server 0.3.0 or newer (bearer sign-in), with push enabled (`GET /api/v1/meta` lists
  `push.providers: ["expo"]`) if the reviewers should see notifications; the current release
  (`marshmail.serverRef` in `package.json`) is best.
- A mailbox without two-factor sign-in (the app has no TOTP field yet) and with sample mail
  (`scripts/seed-mail.sh` in the `marshmail` repository seeds the dev stack). The sign-in screen
  accepts the address in any of the forms `demo.example.org`, `https://demo.example.org/` or
  `https://demo.example.org/api/v1` (`src/lib/serverUrl.ts`).

### Ads

**No, my app does not contain ads.** No ad SDK; the advertising ID permission is removed from the
manifest (`android.blockedPermissions`).

### Advertising ID (asked with Data safety or under App content)

**No.** `com.google.android.gms.permission.AD_ID` is blocked and the merged release manifest does
not contain it; no library reads the advertising ID.

### Content rating (IARC questionnaire)

- E-mail address for IARC: `<CONTACT EMAIL>`.
- Category: **Utility, Productivity, Communication, or Other** (a mail client, not a game, social
  network or content aggregator).
- Violence, fear, sexuality, nudity, language, controlled substances, crude humour, gambling and
  simulated gambling: **No** to every question – the app ships no content of its own.
- Users can interact or exchange content with other users (text, images): **Yes** – sending and
  receiving e-mail is the purpose of the app.
- Shares the user's current physical location with other users: **No** – no location access.
- Allows users to purchase digital goods: **No**.
- Unrestricted internet access or web browser: **No** – links open in the user's own browser
  (Custom Tab); the app itself loads only the user's server and, if allowed, images of a message.
- Expected result: the lowest age rating of each authority with the interactive element "Users
  Interact". Mail from other people is user-generated content the publisher does not control,
  which the "interact" answer covers.

### Target audience and content

- Target age groups: **18 and over** (publisher's declaration). A self-hosted mail client for
  adults and organisations; choosing only 18+ keeps the app out of the Families policy, and no
  feature is designed for children. Selecting 13–17 as well is possible and does not change the
  app, but brings more checks.
- Could the app unintentionally appeal to children: **No** (no characters, games or child-oriented
  design).
- Store listing appeals to children: **No**.

### News app

**No** – it shows the user's own mail, not news content.

### Government apps, financial features, health

- Government app: **No**.
- Financial features: **My app doesn't provide any financial features.**
- Health apps: **My app does not have any health features.**
- COVID-19 contact tracing and status (only if the form still asks): **not** a contact tracing or
  status app.

### Sensitive permissions and other declarations

None is needed. The release manifest has no SMS, call log, location, all-files, photo and video
(`READ_MEDIA_*`), accessibility, VPN, `QUERY_ALL_PACKAGES`, exact alarm, full-screen intent or
foreground service permission; attachments come from the system document and photo pickers.

## Data safety (publisher's declaration)

Google's definitions ([Provide information for Google Play's Data safety
section](https://support.google.com/googleplay/android-developer/answer/10787469)):

- **Collected** means transmitted off the device by the app, its libraries and SDKs included,
  whoever receives it. Exempt: data processed only on the device, end-to-end encrypted data, and
  ephemeral processing (declared in the form, not shown).
- **Shared** means transferred to a third party. Exempt: transfers to a service provider
  processing data on the developer's behalf, transfers based on a specific user-initiated action,
  legal requests and fully anonymised data.
- Firebase states what its SDKs send ([Data disclosure for Google
  Play](https://firebase.google.com/docs/android/play-data-disclosure)): Cloud Messaging sends the
  app version and the Firebase user agent "to send messages to the client app" and depends on
  Firebase Installations, which sends the **Firebase installation ID** (Google's own example of
  "Device or other IDs"); encrypted in transit (HTTPS). Expo publishes no Data safety guidance for
  `expo-notifications`; Expo stores push tokens to deliver notifications
  ([Privacy explained](https://expo.dev/privacy-explained)).

What the code sends (details and sources in `PRIVACY.md`):

| Recipient                                               | What                                                                                                                                                                                                     | When                                                                                                                                     |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| the user's Marshmail server (address typed by the user) | mailbox address and password (sign-in), device name, random installation id, app version, mail and attachments, searches, settings, filters, labels, push token and chosen accounts                      | while the app is used; push data only after the user switches notifications on                                                           |
| Google (Firebase Installations and Cloud Messaging)     | Firebase installation ID, FCM token, app version, Firebase user agent                                                                                                                                    | at every app start in a build with `google-services.json` (FCM auto-init is on by default and `FirebaseMessaging` is an eager component) |
| Expo (`exp.host`)                                       | FCM token, package name, Expo project ID, expo-notifications' random installation id                                                                                                                     | when the user switches notifications on, and at each start while they are on                                                             |
| Expo and Google, sent by the server                     | Expo push token, account, thread and message ids, count (a generic title only for app versions before notification content); the app then fetches sender, subject and snippet from the user's own server | for new Inbox mail, notifications on                                                                                                     |
| hosts named in a message                                | the request for a remote image (IP address, time)                                                                                                                                                        | only after "Show images" or with "Always display external images"                                                                        |

### Recommended answers

| Question                                                              | Answer                                                                                                                | Why                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does your app collect or share any of the required user data types?   | **Yes**                                                                                                               | the Firebase installation ID leaves the device at every start; mail goes to the user's server                                                                                                                                                                       |
| Is all of the user data collected by your app encrypted in transit?   | **Yes**                                                                                                               | the release build allows no cleartext traffic (no `usesCleartextTraffic`, target SDK 36), Firebase and Expo use HTTPS                                                                                                                                               |
| Which account creation methods does your app support?                 | **My app does not allow users to create an account**                                                                  | the app signs in to a mailbox that already exists on a server the user runs; it neither creates accounts nor links to a sign-up flow, so the [account deletion requirement](https://support.google.com/googleplay/android-developer/answer/13327111) does not apply |
| Do you provide a way for users to request that their data is deleted? | **Yes**, URL `https://github.com/marshmail/marshmail-mobile/blob/main/PRIVACY.md#your-choices-and-deleting-your-data` | sign-out and the notification switch delete the device registration; data on the server is the server operator's; the publisher holds none                                                                                                                          |

Data types: each **Collected: yes, Shared: no, Processed ephemerally: no**. "Shared: no" because the
user's server is a destination the user chose and typed in (a user-initiated transfer), and Google
and Expo process the data to deliver notifications on the publisher's behalf (service providers).

| Data type                                   | Required or optional | Purposes                              | What it is                                                                                                                                                                                        |
| ------------------------------------------- | -------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personal info → Email address               | required             | App functionality, Account management | the mailbox address used to sign in; addresses of added accounts and recipients                                                                                                                   |
| Personal info → Name                        | optional             | App functionality                     | account display names and sender and recipient names in mail                                                                                                                                      |
| Messages → Emails                           | required             | App functionality                     | reading, writing and sending mail through the user's server                                                                                                                                       |
| Photos and videos → Photos                  | optional             | App functionality                     | images the user attaches or inserts from the system photo picker                                                                                                                                  |
| Files and docs                              | optional             | App functionality                     | files the user attaches from the system document picker                                                                                                                                           |
| App activity → In-app search history        | optional             | App functionality                     | searches run on and remembered by the user's server                                                                                                                                               |
| App activity → Other user-generated content | optional             | App functionality                     | signature, filters and labels stored on the user's server                                                                                                                                         |
| Device or other IDs                         | required             | App functionality                     | Firebase installation ID and FCM token (Google, every start); Expo push token (Expo and the user's server, when notifications are on); random installation id and device name (the user's server) |

Not collected: location, financial info, health and fitness, contacts (address suggestions come
from the server, not the phone's contacts), calendar, audio, web browsing history, app
interactions, crash logs and diagnostics (no crash or analytics SDK), "other" personal info, user
IDs and the advertising ID. The mailbox password is sent to the user's server to sign in; Play has
no "password" data type, and it is part of "Account management" above.

### Judgment calls and the alternatives

- **Mail sent to the user's own server.** Google's definition counts any transmission off the
  device, and its exemption for data stored in the user's own storage requires that the app
  "never collects or accesses" the data, which a mail client does. So the recommendation above
  declares e-mail address, names, emails, photos, files, search history and user content as
  collected (and not shared). **Alternative:** declare only "Device or other IDs", on the view
  that the publisher never receives any of it and the server is the user's own. That makes the
  listing look emptier but risks a policy finding if a reviewer applies the definition literally;
  `PRIVACY.md` stays accurate either way, because it describes what is sent where rather than
  using Play's categories.
- **Device or other IDs: required, not optional.** With a Firebase build the FCM library registers
  at every start even if notifications stay off, so the ID is not optional in practice. If the app
  later disables FCM auto-init (`firebase_messaging_auto_init_enabled` = `false` in the manifest
  and a token only when the user switches notifications on), this can become **optional**.
- **Firebase user agent and app version** sent by the Firebase SDKs: Firebase says the user agent
  is never linked to a user or device identifier; it is not listed separately. The conservative
  alternative adds "App info and performance → Other app performance data" (App functionality).
- **Remote images.** A request to a sender's server after the user chose to show images is not
  declared: the user initiates it and the app transmits nothing of its own beyond the request.

## Release manifest permissions

From the merged release manifest
(`android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`,
build of 2026-11-26 with the Firebase configuration; check it again after adding a native
dependency):

| Permission                                                      | Reason                                                                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `android.permission.INTERNET`                                   | the user's Marshmail server; Expo and FCM for notifications                                           |
| `android.permission.ACCESS_NETWORK_STATE`                       | online/offline detection (`@react-native-community/netinfo`) to reconnect the event stream            |
| `android.permission.ACCESS_WIFI_STATE`                          | declared by NetInfo for the connection type; the app reads no SSID and requests no location           |
| `android.permission.VIBRATE`                                    | haptic feedback (`expo-haptics`, swipe threshold) and notification vibration                          |
| `android.permission.POST_NOTIFICATIONS`                         | new-mail notifications; asked at runtime on Android 13+ only when the user switches them on           |
| `android.permission.WAKE_LOCK`                                  | FCM message delivery (Firebase Messaging)                                                             |
| `com.google.android.c2dm.permission.RECEIVE`                    | receiving FCM messages (Firebase Messaging)                                                           |
| `dev.marshmail.mobile.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | AndroidX core's internal signature permission for receivers registered at runtime; not shown to users |

None is a sensitive or restricted permission that needs a Play declaration form. Permissions that
libraries declare but no feature uses (camera, microphone, storage, overlay, biometrics, boot,
install referrer, advertising ID, launcher badges) are removed with `android.blockedPermissions` in
`app.config.js` (README, "Android permissions").

## Not covered by the repository

The publisher still has to:

- create the Google Play developer account, pay the registration fee and pass identity (and, for
  an organisation, D-U-N-S) verification; the public developer name and address come from there;
- fill in `<PUBLISHER NAME>`, `<CONTACT EMAIL>` and `<EFFECTIVE DATE>` in `PRIVACY.md`;
- create and keep the upload key and build the bundle (`npm run build:aab`, README "Building for
  production"), with the Firebase and Expo push configuration (README "Push notifications");
- for a personal developer account created after November 2023, run a closed test with at least
  12 testers for at least 14 days before production access
  ([testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465));
- run the public HTTPS demo server and test mailbox for app access, and fill in the placeholders of
  the reviewer instructions;
- choose the countries, accept the Play declarations (export laws, content guidelines) and answer
  any form the Console adds after this document was written;
- take the phone screenshots (`images/phoneScreenshots/`) if they are not committed yet.
