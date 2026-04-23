using YoutubeAIStreaming.Dtos;
using YoutubeAIStreaming.Enums;

namespace YoutubeAIStreaming.Interfaces
{
    public interface IGrokService
    {
        Task<IEnumerable<GenerateConversationOutputDto>> GenerateConversationTextAsync(GenerateConversationInputDto conversationText);
        Task<byte[]> GenerateAudioAsync(string audioText, Voices voice);

    }
}
