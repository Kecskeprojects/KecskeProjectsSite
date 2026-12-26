namespace FirewallCompanion.Constants;

public static class FirewallConstants
{
    public const string FWPolicyProgID = "HNetCfg.FwPolicy2";
    public const string FWRuleProgID = "HNetCfg.FWRule";

    public const string ruleNameTCP = "RDP Whitelist TCP";
    public const string ruleNameUDP = "RDP Whitelist UDP";

    public const string ServerBlocklistRuleName = "Server Blocklist";
    public const string ServerBlocklistRuleDescription = "Blocks all inbound traffic from specified IP addresses. Created and modified by KecskeProjects Firewall Companion.";

    public const string RDPPort = "3389";
    public const string ApplicationName = "%SystemRoot%\\system32\\svchost.exe";
    public const string RuleDescription = "Allows RDP access from specified IP addresses. Created and modified by KecskeProjects Firewall Companion.";

    public const string EventLogSource = "Firewall Companion";

    public static readonly TimeSpan UpdateInterval = TimeSpan.FromSeconds(5);
}
