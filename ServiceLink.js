.pragma library

// Where this plugin's service announces itself to its own bar widgets. On
// Omarchy's bar they get it from bar.shell.serviceFor(), but widgets hosted by
// a replacement bar such as Shibumi are given a shell without that lookup.
var service = null
