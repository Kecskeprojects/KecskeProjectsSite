// This file is used by Code Analysis to maintain SuppressMessage
// attributes that are applied to this project.
// Project-level suppressions either have no target or are given
// a specific target and scoped to a namespace, type, member, etc.

using System.Diagnostics.CodeAnalysis;

[assembly: SuppressMessage("Usage", "CA2254:Template should be a static expression", Justification = "Potential performance hit is negligible for our purposes", Scope = "namespaceanddescendants", Target = "N:Backend")]
[assembly: SuppressMessage("Performance", "CA1873:Avoid potentially expensive logging", Justification = "Potential performance hit is negligible for our purposes", Scope = "namespaceanddescendants", Target = "N:Backend")]
[assembly: SuppressMessage("Performance", "CA1848:Use the LoggerMessage delegates", Justification = "Potential performance hit is negligible for our purposes, as for CA2254 and CA1873: the log messages are interpolated strings", Scope = "namespaceanddescendants", Target = "N:Backend")]
[assembly: SuppressMessage("Security", "CA5351:Do Not Use Broken Cryptographic Algorithms", Justification = "MD5 only turns a file's path into a short identifier for the URL; it protects nothing, the access check is by the category's roles", Scope = "member", Target = "~M:Backend.Tools.EncryptionTools.GetMD5HashHexString(System.String)~System.String")]
