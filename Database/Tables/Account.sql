CREATE TABLE [dbo].[Account]
(
	[AccountId] INT NOT NULL IDENTITY, 
    [Password] VARBINARY(84) NOT NULL, 
    [SecretKey] VARBINARY(84) NOT NULL, 
    [UserName] NVARCHAR(200) NOT NULL, 
    [RegistrationStatus] TINYINT NOT NULL CONSTRAINT [DF_Account_RegistrationStatus] DEFAULT 0, -- 0: waiting, 1: approved, 2: rejected
    [RegistrationIpAddress] VARCHAR(45) NULL, 
    [LastLoginOnUtc] DATETIME NULL, 
    [CreatedOnUtc] DATETIME NOT NULL CONSTRAINT [DF_Account_CreatedOnUtc] DEFAULT GETUTCDATE(), 
    [ModifiedOnUtc] DATETIME NOT NULL CONSTRAINT [DF_Account_ModifiedOnUtc] DEFAULT GETUTCDATE(), 
    CONSTRAINT [PK_Account_AccountId] PRIMARY KEY ([AccountId]),
    CONSTRAINT [UQ_Account_UserName] UNIQUE ([UserName])
)
