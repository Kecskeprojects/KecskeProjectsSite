CREATE TABLE [dbo].[FileDirectory]
(
	[FileDirectoryId] INT NOT NULL IDENTITY, 
    [Path] NVARCHAR(400) NOT NULL, -- Relative to the base file directory, with "/" separators
    [CreatedOnUtc] DATETIME NOT NULL CONSTRAINT [DF_FileDirectory_CreatedOnUtc] DEFAULT GETUTCDATE(), 
    [ModifiedOnUtc] DATETIME NOT NULL CONSTRAINT [DF_FileDirectory_ModifiedOnUtc] DEFAULT GETUTCDATE(), 
    CONSTRAINT [PK_FileDirectory_FileDirectoryId] PRIMARY KEY ([FileDirectoryId]),
    CONSTRAINT [UQ_FileDirectory_Path] UNIQUE ([Path])
)
