using Microsoft.AspNetCore.Mvc;
using System.Text;
using System.Text.Json;
using YoutubeAIStreaming.Dtos;
using YoutubeAIStreaming.Enums;
using YoutubeAIStreaming.Interfaces;

namespace YoutubeAIStreaming.Controllers
{
    [ApiController]
    [Route("api/streamer")]
    public class StreamerEndpoints : ControllerBase
    {
        private readonly IGrokService _grokService;

        public StreamerEndpoints(IGrokService grokService)
        {
            _grokService = grokService;
        }

        [HttpPost("generate")]
        public async Task GenerateConversation([FromBody] GenerateConversationRequestDto request, CancellationToken cancellationToken)
        {
            Response.Headers.ContentType = "text/event-stream";
            Response.Headers.CacheControl = "no-cache";
            Response.Headers.Connection = "keep-alive";

            string startInstruction = request.StartWith != null
                ? $" IMPORTANT: {request.StartWith} must speak first in this continuation."
                : string.Empty;

            string userMessage = request.PreviousConversation != null
                ? $"Here is the previous podcast exchange:\n\n{request.PreviousConversation}\n\nBriefly react to where that left off (1-2 messages max), then naturally pivot to a BRAND NEW related topic that feels like it emerged organically from the conversation. Do not continue the same thread — find fresh ground. The podcast never ends, so end your 15 messages mid-thought or heading somewhere new.{startInstruction}"
                : $"Start a podcast conversation about: {request.Topic}";

            var input = new GenerateConversationInputDto(userMessage);
            IEnumerable<GenerateConversationOutputDto> messages = await _grokService.GenerateConversationTextAsync(input);

            var voiceMap = new Dictionary<string, Voices>(StringComparer.OrdinalIgnoreCase)
            {
                { "Jim", Voices.rex },
                { "Sam", Voices.ara },
            };

            foreach (GenerateConversationOutputDto message in messages)
            {
                if (cancellationToken.IsCancellationRequested) break;

                Voices voice = voiceMap.GetValueOrDefault(message.user, Voices.eve);
                byte[] audio = await _grokService.GenerateAudioAsync(message.message, voice);

                var payload = new
                {
                    user = message.user,
                    message = message.message,
                    audioBase64 = Convert.ToBase64String(audio)
                };

                string json = JsonSerializer.Serialize(payload);
                byte[] sseBytes = Encoding.UTF8.GetBytes($"data: {json}\n\n");
                await Response.Body.WriteAsync(sseBytes, cancellationToken);
                await Response.Body.FlushAsync(cancellationToken);
            }
        }
    }
}
