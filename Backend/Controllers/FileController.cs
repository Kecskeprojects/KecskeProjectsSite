using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class FileController(
    ILogger<FileController> logger,
    FileStorageService fileStorageService
    ) : ApiControllerBase<FileStorageService>(logger, fileStorageService)
{
    [Authorize]
    [HttpGet]
    public async Task<IActionResult> GetCategories()
    {
        List<FileDirectoryData> categories = await service.GetFileDirectories(LoggedInAccount!);

        return ContentResult(categories);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileDirectoryList(string fileDirectoryPath)
    {
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(fileDirectories);
    }

    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetFileList(string fileDirectoryPath)
    {
        List<FileData> files = await service.GetFiles(LoggedInAccount!, fileDirectoryPath);

        return ContentResult(files);
    }

    // The name is in the query, as IIS refuses some in a path, such as "a+b.txt" and "web.config". The browser may keep the file,
    // but asks each time whether it has changed: left to itself, it shows an old file for days without asking
    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetSingle(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        FileInfo file = await service.GetFile(LoggedInAccount!, fileDirectoryPath, fileName);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, NoCache = true };
        return PhysicalFile(file.FullName, "application/octet-stream", file.Name, enableRangeProcessing: true);
    }

    // The request waits while the thumbnail is made. The browser keeps it, and when it asks again later, the ETag, which changes
    // with the file, makes the answer a 304 if it still has the right one
    [Authorize]
    [HttpGet("{*fileDirectoryPath}")]
    public async Task<IActionResult> GetThumbnail(string fileDirectoryPath, [FromQuery] string? fileName)
    {
        string thumbnailPath = await service.GetThumbnailPath(LoggedInAccount!, fileDirectoryPath, fileName, HttpContext.RequestAborted);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, MaxAge = MediaConstants.ThumbnailBrowserCacheAge };
        return PhysicalFile(thumbnailPath, "image/jpeg", null, new EntityTagHeaderValue($"\"{Path.GetFileNameWithoutExtension(thumbnailPath)}\""));
    }

    // The web.config's maxAllowedContentLength is the upload limit; ASP.NET Core's own would refuse over 30 MB
    [Authorize]
    [HttpPost("{*fileDirectoryPath}")]
    [DisableFormValueModelBinding]
    [DisableRequestSizeLimit]
    public async Task<IActionResult> Upload([FromRoute] string fileDirectoryPath, [FromQuery] long offset, [FromQuery] long? totalSize)
    {
        if (totalSize is null)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "The size of the uploaded file is missing.");
        }

        if (!Request.ContentType?.StartsWith("multipart/form-data", StringComparison.OrdinalIgnoreCase) ?? true)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "The request does not contain valid multipart form data.");
        }

        string? boundary = HeaderUtilities.RemoveQuotes(MediaTypeHeaderValue.Parse(Request.ContentType).Boundary).Value;
        if (string.IsNullOrWhiteSpace(boundary))
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "Missing boundary in multipart form data.");
        }

        CancellationToken cancellationToken = HttpContext.RequestAborted;
        bool isComplete = await service.SaveViaMultipartReaderAsync(LoggedInAccount!, fileDirectoryPath, offset, totalSize.Value, boundary, Request.Body, cancellationToken);
        return MessageResult(isComplete ? "File uploaded." : "Part of the file received.");
    }
}
