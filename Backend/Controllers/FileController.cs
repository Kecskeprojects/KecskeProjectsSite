using Backend.ApiServices;
using Backend.Communication.Internal;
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
[Route("api/[controller]/[action]")]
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
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetFileDirectoryList(string? targetPath)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(LoggedInAccount!, targetPathDetails);

        return ContentResult(fileDirectories);
    }

    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetFileList(string? targetPath)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        List<FileData> files = await service.GetFiles(LoggedInAccount!, targetPathDetails);

        return ContentResult(files);
    }

    // The name is in the query, as IIS refuses some in a path, such as "a+b.txt" and "web.config"
    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetSingle(string? targetPath, [FromQuery] string? fileName)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        string fileRoute = await service.GetFileRoute(LoggedInAccount!, targetPathDetails, fileName);

        return PhysicalFile(fileRoute, "application/octet-stream", Path.GetFileName(fileRoute), enableRangeProcessing: true);
    }

    // The request waits while the thumbnail is made. The browser keeps it, and when it asks again later, the ETag, which changes
    // with the file, makes the answer a 304 if it still has the right one
    [Authorize]
    [HttpGet("{*targetPath}")]
    public async Task<IActionResult> GetThumbnail(string? targetPath, [FromQuery] string? fileName)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
        string thumbnailPath = await service.GetThumbnailPath(LoggedInAccount!, targetPathDetails, fileName, HttpContext.RequestAborted);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, MaxAge = MediaConstants.ThumbnailBrowserCacheAge };
        return PhysicalFile(thumbnailPath, "image/jpeg", null, new EntityTagHeaderValue($"\"{Path.GetFileNameWithoutExtension(thumbnailPath)}\""));
    }

    // The web.config's maxAllowedContentLength is the upload limit; ASP.NET Core's own would refuse over 30 MB
    [Authorize]
    [HttpPost("{*targetPath}")]
    [DisableFormValueModelBinding]
    [DisableRequestSizeLimit]
    public async Task<IActionResult> Upload([FromRoute] string? targetPath, [FromQuery] long offset, [FromQuery] long? totalSize)
    {
        FileStorageTargetPathDetails targetPathDetails = new(targetPath);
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
        bool isComplete = await service.SaveViaMultipartReaderAsync(LoggedInAccount!, targetPathDetails, offset, totalSize.Value, boundary, Request.Body, cancellationToken);
        return MessageResult(isComplete ? "File uploaded." : "Part of the file received.");
    }
}
