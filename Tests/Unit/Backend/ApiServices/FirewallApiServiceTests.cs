using Backend.ApiServices;
using Backend.Communication.Internal;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace Tests.Unit.Backend.ApiServices;

// What the pipeline's SecurityTests don't show: the refused addresses, and how long an address is allowed
public class FirewallApiServiceTests
{
    private readonly IPermittedIpAddressService permittedIpAddressService = Substitute.For<IPermittedIpAddressService>();
    private readonly IBlockedIpAddressService blockedIpAddressService = Substitute.For<IBlockedIpAddressService>();
    private readonly FirewallApiService service;

    public FirewallApiServiceTests()
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.RDPAccessExpirationMinutesKey] = "60" })
            .Build();
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero));
        service = new FirewallApiService(permittedIpAddressService, blockedIpAddressService, configuration, clock);
    }

    [Fact]
    public async Task AddToRDPWhitelistAsync_InvalidAddress_Throws400AndChangesNothing()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.AddToRDPWhitelistAsync(1, "1.2.3.04", "5.6.7.8"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(permittedIpAddressService.ReceivedCalls());
    }

    [Fact]
    public async Task AddToRDPWhitelistAsync_ValidAddress_AllowsItForTheConfiguredTime()
    {
        await service.AddToRDPWhitelistAsync(1, "1.2.3.4", "5.6.7.8");

        await permittedIpAddressService.Received(1).AddAsync(1, "1.2.3.4", new DateTime(2026, 11, 27, 13, 0, 0, DateTimeKind.Utc));
    }

    [Theory]
    [InlineData("1.2.3.04")]
    [InlineData("192.168.1.1")]
    public async Task AddToServerBlocklistAsync_InvalidOrHomeAddress_Throws400AndChangesNothing(string ipAddress)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.AddToServerBlocklistAsync(1, ipAddress, "5.6.7.8"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(blockedIpAddressService.ReceivedCalls());
    }
}
