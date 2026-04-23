using OpenAI;
using OpenAI.Chat;
using System.ClientModel;
using System.Net.Http.Headers;
using YoutubeAIStreaming.Interfaces;
using YoutubeAIStreaming.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
    options.AddPolicy("Dev", policy =>
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()));

var apiKey = builder.Configuration["Grok:ApiKey"]
    ?? throw new InvalidOperationException("Grok:ApiKey is not configured in user secrets");

builder.Services.AddSingleton(_ =>
    new ChatClient(
        "grok-4-1-fast-non-reasoning",
        new ApiKeyCredential(apiKey),
        new OpenAIClientOptions { Endpoint = new Uri("https://api.x.ai/v1") }));

builder.Services.AddHttpClient("GrokTts", client =>
{
    client.BaseAddress = new Uri("https://api.x.ai/v1/");
    client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
});

builder.Services.AddScoped<IGrokService, GrokService>();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("Dev");
app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();

app.Run();
