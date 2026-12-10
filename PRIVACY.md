# Privacy policy of the Marshmail Android app

Effective date: `<EFFECTIVE DATE>`

This policy covers the Marshmail app for Android (package `dev.marshmail.mobile`, called "the app"),
published on Google Play by `<PUBLISHER NAME>` ("we"). Contact: `<CONTACT EMAIL>`.

The app is the open-source mail client of [Marshmail](https://github.com/marshmail/marshmail), a mail
system that you or your organisation run on your own server. Its source code is public at
<https://github.com/marshmail/marshmail-mobile>, so every statement below can be checked against it.

## Summary

- The app works only with a Marshmail server whose address you enter. Your mail, your mailbox
  password and your settings go to that server and nowhere else. **We run no server that receives
  your mail or your account data, and we have no access to your server.**
- There is no account with us. The app contains no ads, no analytics, no tracking and no crash
  reporting, and it does not use the advertising ID.
- New-mail notifications, if you switch them on, are delivered through the Expo push service and
  Google Firebase Cloud Messaging. What travels through them contains no sender, subject or text:
  the app then fetches those from your server and shows them on your phone.

## Who is responsible for your data

The Marshmail server you sign in to is run by you or by someone you chose (for example your
employer). Whoever runs that server decides what is stored on it, for how long and who can see it;
their privacy policy applies to the data held there. We publish the app only and do not act on
behalf of that operator.

## What the app sends to your Marshmail server

All of this goes only to the server address you enter on the sign-in screen, over HTTPS (the app
from Google Play refuses unencrypted `http://` connections):

- **Sign-in:** your mailbox address and password, once, to obtain a sign-in token. The password is
  not stored on the device. While you type the server address, the app asks that address for its
  version (`/api/v1/meta`) to tell you whether it is a Marshmail server.
- **Device name:** the name of your phone as set in its settings (or its model name), so that you
  can recognise this sign-in in the list of signed-in devices. It can contain your name if your
  phone's name does.
- **App identification:** with every request the app sends its version and a random 8-character
  identifier of this installation, so the server can tell its own changes apart. The identifier
  is created by the app and is not derived from your device.
- **Your mail and what you do with it:** reading, sending, drafts, attachments and images you
  choose to attach (from the system file or photo picker; the app has no access to your files or
  photos otherwise), labels, filters, searches, snoozes, your signature and other settings, and
  mail accounts you add (including their passwords, which the server needs to reach your mail
  provider).
- **Notifications, if you switch them on:** the push token of this device (see below) and which of
  your accounts should notify you. When a notification arrives, the app asks your server for the
  sender, subject and the first words of the new messages, to show them in the notification.

## What stays on your device

- In the Android Keystore-protected secure storage: the server address, the sign-in token and the
  installation identifier. They are excluded from Android backups.
- In the app's private storage: your device preferences (theme, list density, swipe actions,
  confirmations, image display, language) and whether notifications are switched on.
- In memory only, cleared when you close the app or sign out: the mail lists and messages loaded
  from your server.
- In the app's cache: attachments you open (to hand them to another app through the Android share
  sheet) and attachment thumbnails. Android may clear the cache at any time; you can clear it in
  the system settings of the app.

## Third parties

The app contacts no third party except in the cases below.

### Push notifications: Google Firebase Cloud Messaging and Expo

New-mail notifications on Android are delivered by Google Firebase Cloud Messaging (FCM), which
requires Google Play services, through the Expo push service run by 650 Industries, Inc. (Expo).

- **Google (FCM).** The Google Play version of the app includes Google's Firebase Cloud Messaging
  library. As Google's library is designed to do, it registers the app with FCM when the app
  starts, also before you switch notifications on: it creates a Firebase installation ID and an
  FCM registration token and sends them to Google together with the app version and technical
  information about the Firebase libraries. Google uses them to deliver messages to this app. See
  [Privacy and Security in Firebase](https://firebase.google.com/support/privacy).
- **Expo.** When you switch notifications on, the app sends the FCM registration token, the app's
  package name, the Expo project ID and a random identifier created by the notification library
  to Expo (`exp.host`) and receives an Expo push token. See
  [Expo's privacy policy](https://expo.dev/privacy).
- **Your server** stores the Expo push token and the accounts you chose. When new mail arrives in
  an Inbox, it sends Expo a message that Expo forwards through FCM to your phone. The message
  contains only the identifiers of the account, the conversation and the new messages, their
  number and, for older versions of the app, a generic title ("New message" or "N new messages"):
  **no sender, subject, text or e-mail address**. Expo and Google can see the token, these
  identifiers and the time, that is, that this device received mail at a given time.
- **On your phone,** the message wakes the app, which asks your server (directly, over the same
  encrypted connection as all your mail) for the sender, subject and first words of the new
  messages and shows them in the notification. If your server cannot be reached within a few
  seconds, the notification shows the generic title instead. Like any notification, it can appear
  on the lock screen; Android's notification settings let you hide sensitive content there or turn
  the "New mail" notifications off. Signing out removes the app's notifications.

Notifications are off until you switch on "Inbox notifications" in Settings → General settings. If you never switch them on,
no token is sent to Expo or to your server.

### Images and links in messages

- **Remote images** in a message (pictures that the sender hosts on the internet) are blocked by
  default. If you choose to show them, for one message or always (Settings → General settings → Images), your phone
  loads them directly from the sender's servers or the servers named in the message. Those servers
  can then see your IP address, the time and that the message was opened, which senders sometimes
  use for tracking. Images attached to or embedded in the message come from your Marshmail server.
- **Links** you tap open in your browser (a Custom Tab), `mailto:` and `tel:` links in the matching
  app. The browser and the website's own privacy policies apply there.

### Google Play

Google Play delivers and updates the app and may collect data under Google's own terms, for
example installs, crashes reported by Android ("Android vitals") and reviews. We do not add
anything to that.

## What we receive

We, the publisher, receive no personal data from the app. We may see aggregated statistics that
Google Play and Firebase provide to app publishers (for example the number of installs). We do not
sell data, use it for advertising or share it with anyone.

## Security

The connection to your server, to Expo and to Google is encrypted with TLS (HTTPS). The sign-in
token is kept in the Android Keystore-protected secure storage and sent only in a request header,
never in a URL. Messages are shown in a locked-down view that runs no scripts from the message and
loads no remote content unless you allow images.

## Your choices and deleting your data

The app has no account with us, so there is nothing we can delete for you. Your data lives on your
Marshmail server and on your device:

- **Stop notifications:** switch "Inbox notifications" off in Settings → General settings. The app asks
  your server to delete the push registration of this device. Revoking the notification permission
  of the app in Android's settings also switches notifications off and deletes the registration the
  next time the app starts while you are signed in.
- **Sign out** (Settings → About the app → Sign out, or from the account menu): the app deletes the sign-in
  token from the device, forgets the notification choice and asks your server to end the session;
  the server deletes the push registration of this device together with the session. If the
  device is offline at that moment, the app still signs out locally and you can end the session
  from another device's list of signed-in devices.
- **Delete everything on the device:** uninstall the app, or clear its storage in Android's
  settings. The Firebase installation ID and FCM token stored by Google are deleted according to
  Google's retention rules for inactive installations.
- **Data on your server** (mail, accounts, settings, sessions) is managed by whoever runs the
  server. You can remove mail accounts in the app (Settings → the account → Remove account from Marshmail) and end other
  sessions under Settings → About the app → Sessions and devices; anything else, including deleting your
  Marshmail user, is done by the server's administrator.

## Children

The app is a general-purpose mail client and is not directed at children.

## Changes

We will publish changes to this policy in this file; its history is in the
[git history of the repository](https://github.com/marshmail/marshmail-mobile/commits/main/PRIVACY.md).
The effective date at the top shows the current version.

## Contact

Questions about this policy: `<CONTACT EMAIL>`. Questions about data on your Marshmail server: the
administrator of that server.
