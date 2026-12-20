CREATE TABLE [dbo].[BlockedIpAddress]
(
	[BlockedIpAddressId] INT NOT NULL IDENTITY, 
	[IpAddress] VARCHAR(45) NOT NULL,
	[BlockedByAccountId] INT NOT NULL,
	[RejectedAccountId] INT NULL, -- The rejected registration the address came from, if any
	[CreatedOnUtc] DATETIME NOT NULL CONSTRAINT [DF_BlockedIpAddress_CreatedOnUtc] DEFAULT GETUTCDATE(),
    CONSTRAINT [PK_BlockedIpAddress_BlockedIpAddressId] PRIMARY KEY ([BlockedIpAddressId]),
    CONSTRAINT [FK_BlockedIpAddress_BlockedByAccountId] FOREIGN KEY ([BlockedByAccountId]) REFERENCES [Account] ([AccountId]),
    CONSTRAINT [FK_BlockedIpAddress_RejectedAccountId] FOREIGN KEY ([RejectedAccountId]) REFERENCES [Account] ([AccountId]),
    CONSTRAINT [UQ_BlockedIpAddress_IpAddress] UNIQUE ([IpAddress])
)
