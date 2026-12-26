# Libraries

Assemblies that `FirewallCompanion.csproj` references from this folder instead of from NuGet.

## Interop.NetFwTypeLib.dll

The .NET types for Windows Firewall's COM API (`INetFwPolicy2`, `INetFwRule` and the rest), which `FirewallRuleService` and `FirewallTools` use.

- **Why it's checked in:** with a `COMReference` in the project file, MSBuild would generate it on every build. Only Visual Studio's MSBuild can do that: `dotnet build` fails with MSB4803. With the generated file checked in, `dotnet build` works.
- **Not deployed:** `FirewallCompanion.csproj` references it with `EmbedInteropTypes`, so the compiler copies the types it uses into `FirewallCompanion.dll`. The file isn't in the build or publish output, and the server uses its own `FirewallAPI.dll`.
- **What it holds:** the whole `NetFwTypeLib` 1.0 type library (GUID `58fbcf7c-e7a9-467c-80b3-fc65e8fcca08`): all 19 `INetFw*` interfaces, including `INetFwRule2` and `INetFwRule3`, and their 9 enums. Using another member or interface from these needs no new file.
- **When to regenerate it:** only if a later Windows version adds an interface to the type library that the companion should use. Microsoft doesn't change a published COM interface, so the ones in this file stay valid.
- **Origin:** generated on 2026-11-25 by Visual Studio 2026's MSBuild from the `COMReference` below, on Windows 10 22H2 (`FirewallAPI.dll` 10.0.19041.4291). SHA-256 `cece789fa98c310c8bd134de6c64c9e5942596b3221baed53c634b2300c42fe6`. Every generation gets a new module ID, even from the same type library, so a different hash alone doesn't mean the types changed.

### Regenerating it

1. In `FirewallCompanion.csproj`, replace the `<Reference Include="Interop.NetFwTypeLib">` item with the COM reference that Visual Studio writes when you add "NetFwTypeLib" from the COM tab of the Reference Manager:

   ```xml
   <COMReference Include="NetFwTypeLib">
     <VersionMinor>0</VersionMinor>
     <VersionMajor>1</VersionMajor>
     <Guid>58fbcf7c-e7a9-467c-80b3-fc65e8fcca08</Guid>
     <Lcid>0</Lcid>
     <WrapperTool>tlbimp</WrapperTool>
     <Isolated>false</Isolated>
     <EmbedInteropTypes>true</EmbedInteropTypes>
   </COMReference>
   ```

2. Build the companion in Visual Studio, or with its MSBuild from the repository root (Git Bash):

   ```bash
   "/c/Program Files/Microsoft Visual Studio/18/Community/MSBuild/Current/Bin/MSBuild.exe" FirewallCompanion/FirewallCompanion.csproj -restore -nologo -v:m
   ```

3. Copy `FirewallCompanion/obj/Debug/net11.0/Interop.NetFwTypeLib.dll` over the file in this folder.
4. Put the `<Reference>` item back (`git checkout -- FirewallCompanion/FirewallCompanion.csproj` if nothing else changed there), then check that `dotnet build FirewallCompanion/FirewallCompanion.csproj` gives 0 warnings.
5. Update the date, versions and hash under "Origin".
